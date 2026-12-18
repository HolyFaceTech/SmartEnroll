<?php

namespace Tests\Feature;

use App\Events\SidebarIndicatorsUpdated;
use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\ActivityLog;
use App\Models\Backup;
use App\Models\Request as DocumentRequest;
use App\Models\Section;
use App\Models\Status;
use App\Models\Strand;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SidebarIndicatorApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        Storage::fake('local');
        Mail::fake();
        CheckMaintenanceMode::syncCache(false);
        config()->set('services.recaptcha.secret', 'test-recaptcha-secret');
    }

    private function createUser(string $role, string $email): User
    {
        return User::create([
            'first_name' => ucfirst($role),
            'last_name' => 'Tester',
            'email' => $email,
            'password' => Hash::make('Password!123'),
            'role' => $role,
            'status' => 'active',
            'email_verified_at' => now(),
        ]);
    }

    private function createStudent(string $lrn = '109500000001'): Student
    {
        $strand = Strand::first() ?? Strand::create([
            'code' => 'STEM',
            'description' => 'Science, Technology, Engineering, and Mathematics',
        ]);

        $student = Student::create([
            'student_number' => '26-'.substr($lrn, -5),
            'lrn' => $lrn,
            'first_name' => 'Juan',
            'last_name' => 'Dela Cruz',
            'email' => "student{$lrn}@example.test",
            'contact_number' => '09171234567',
            'status' => 'enrolled',
        ]);

        $student->profile()->create([
            'date_of_birth' => '2009-05-10',
            'gender' => 'Male',
            'place_of_birth' => 'San Jose',
            'citizenship' => 'Filipino',
            'civil_status' => 'Single',
            'religion' => 'Catholic',
            'home_address' => '123 Main St',
        ]);

        return $student;
    }

    private function createBackupRecord(User $admin, int $index): Backup
    {
        $filename = "backup_test_{$index}.zip";
        $path = "backups/{$filename}";
        Storage::disk('local')->put($path, 'dummy-zip-content');

        return Backup::create([
            'filename' => $filename,
            'type' => 'full',
            'disk' => 'local',
            'path' => $path,
            'size_bytes' => 1024,
            'checksum_sha256' => hash('sha256', $filename),
            'user_id' => $admin->id,
        ]);
    }

    private function createLog(User $user, string $description, ?Carbon $createdAt = null): ActivityLog
    {
        $log = ActivityLog::create([
            'user_id' => $user->id,
            'action' => 'update',
            'description' => $description,
            'ip_address' => '127.0.0.1',
        ]);

        if ($createdAt) {
            $log->timestamps = false;
            $log->forceFill([
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ])->saveQuietly();
        }

        return $log;
    }

    private function softDeleteAt(Model $model, Carbon $deletedAt): void
    {
        $model->delete();
        $model->timestamps = false;
        $model->forceFill(['deleted_at' => $deletedAt])->saveQuietly();
    }

    public function test_endpoint_requires_authentication_and_respects_maintenance_mode(): void
    {
        $this->getJson('/api/sidebar-indicators')->assertStatus(401);

        CheckMaintenanceMode::syncCache(true);

        Sanctum::actingAs($this->createUser('staff', 'staff.maint@example.test'));
        $this->getJson('/api/sidebar-indicators')->assertStatus(503);

        Sanctum::actingAs($this->createUser('admin', 'admin.maint@example.test'));
        $this->getJson('/api/sidebar-indicators')
            ->assertOk()
            ->assertExactJson([
                'indicators' => [
                    'system_status' => 0,
                    'backup' => 0,
                    'recycle_bin' => 0,
                    'activity_logs' => 0,
                ],
            ]);
    }

    public function test_head_and_staff_receive_only_pending_and_processing_request_count(): void
    {
        $student = $this->createStudent();

        // Included (2)
        DocumentRequest::create(['student_id' => $student->id, 'type' => 'Form 137', 'status' => 'pending']);
        DocumentRequest::create(['student_id' => $student->id, 'type' => 'Good Moral', 'status' => 'processing']);

        // Excluded statuses & soft-deleted
        DocumentRequest::create(['student_id' => $student->id, 'type' => 'Copy of Grades', 'status' => 'on hold']);
        DocumentRequest::create(['student_id' => $student->id, 'type' => 'COR', 'status' => 'done']);
        DocumentRequest::create(['student_id' => $student->id, 'type' => 'TOR', 'status' => 'released']);
        DocumentRequest::create(['student_id' => $student->id, 'type' => 'Dismissal', 'status' => 'denied']);
        $trashedReq = DocumentRequest::create(['student_id' => $student->id, 'type' => 'Deleted Req', 'status' => 'pending']);
        $trashedReq->delete();
        $pendingStudent = $this->createStudent('109500000099');
        $pendingStudent->update(['status' => 'pending']);

        foreach (['head', 'staff'] as $role) {
            Sanctum::actingAs($this->createUser($role, "{$role}.ind@example.test"));

            $this->getJson('/api/sidebar-indicators')
                ->assertOk()
                ->assertExactJson([
                    'indicators' => [
                        'students' => 1,
                        'requests' => 2,
                    ],
                ]);
        }
    }

    public function test_admin_receives_exact_processing_status_and_prunable_counts(): void
    {
        $admin = $this->createUser('admin', 'admin.ind@example.test');
        $student = $this->createStudent('109500000002');
        $strand = Strand::first();

        // System Statuses: 2 processing (included), 1 done (excluded), 1 trashed processing (excluded)
        Status::create(['name' => 'Status Proc 1', 'description' => 'Active', 'status' => 'processing']);
        Status::create(['name' => 'Status Proc 2', 'description' => 'Active', 'status' => 'processing']);
        Status::create(['name' => 'Status Done', 'description' => 'Finished', 'status' => 'done']);
        $trashedStatus = Status::create(['name' => 'Status Old Trash', 'description' => 'Old', 'status' => 'processing']);
        $this->softDeleteAt($trashedStatus, now()->subDays(35));

        // Backups: 7 total -> 2 prunable (keep latest 5)
        for ($i = 1; $i <= 7; $i++) {
            $this->createBackupRecord($admin, $i);
        }

        // 3. Activity Logs: 2 old (>= 30 days, included), 1 recent (excluded), 1 old trashed (counted in recycle bin, not active logs)
        $this->createLog($admin, 'Old log 1', now()->subDays(31));
        $this->createLog($admin, 'Old log 2', now()->subDays(45));
        $this->createLog($admin, 'Fresh log', now()->subDays(5));
        $trashedLog = $this->createLog($admin, 'Old trashed log', now()->subDays(40));
        $this->softDeleteAt($trashedLog, now()->subDays(32));

        // Recycle Bin: additional old trashed items across other models + 1 recent trashed item (excluded)
        $oldUser = $this->createUser('staff', 'old.trash@example.test');
        $this->softDeleteAt($oldUser, now()->subDays(31));

        $oldSection = Section::create([
            'name' => 'STEM-11Z',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);
        $this->softDeleteAt($oldSection, now()->subDays(31));

        $oldSubject = Subject::create([
            'code' => 'MATH101',
            'description' => 'General Math',
            'grade_level' => '11',
            'term' => '1st',
            'strand_id' => $strand->id,
        ]);
        $this->softDeleteAt($oldSubject, now()->subDays(31));

        $recentTrashedReq = DocumentRequest::create([
            'student_id' => $student->id,
            'type' => 'Recent Trash',
            'status' => 'pending',
        ]);
        $this->softDeleteAt($recentTrashedReq, now()->subDays(10));

        // Expected recycle_bin prunable = 5 (trashedStatus, trashedLog, oldUser, oldSection, oldSubject)
        Sanctum::actingAs($admin);

        $this->getJson('/api/sidebar-indicators')
            ->assertOk()
            ->assertExactJson([
                'indicators' => [
                    'system_status' => 2,
                    'backup' => 2,
                    'recycle_bin' => 5,
                    'activity_logs' => 2,
                ],
            ]);
    }

    public function test_registrar_mutations_dispatch_realtime_broadcast_events(): void
    {
        Event::fake([SidebarIndicatorsUpdated::class]);
        Http::fake([
            'https://www.google.com/recaptcha/api/siteverify' => Http::response(['success' => true], 200),
        ]);

        $student = $this->createStudent('109500000003');
        $staff = $this->createUser('staff', 'staff.ws@example.test');

        // Verify student first to obtain one-time verification token
        $verifyRes = $this->postJson('/api/public/verify-request', [
            'lrn' => $student->lrn,
            'date_of_birth' => '2009-05-10',
        ])->assertStatus(200);

        // Public request submission -> registrar count becomes 1
        $this->postJson('/api/public/submit-request', [
            'lrn' => $student->lrn,
            'verification_token' => $verifyRes->json('verification_token'),
            'type' => 'Good Moral Certificate',
            'purpose' => 'Scholarship',
            'recaptcha_token' => 'valid-token',
        ])->assertStatus(201);

        Event::assertDispatched(SidebarIndicatorsUpdated::class, function (SidebarIndicatorsUpdated $event) {
            return $event->channelName === 'sidebar.registrar'
                && ($event->indicators['requests'] ?? null) === 1;
        });

        // Staff marks request as done -> registrar count becomes 0
        $docRequest = DocumentRequest::firstOrFail();
        Sanctum::actingAs($staff);

        $this->putJson("/api/staff/requests/{$docRequest->id}/status", [
            'status' => 'done',
        ])->assertOk();

        Event::assertDispatched(SidebarIndicatorsUpdated::class, function (SidebarIndicatorsUpdated $event) {
            return $event->channelName === 'sidebar.registrar'
                && ($event->indicators['requests'] ?? null) === 0;
        });
    }

    public function test_admin_mutations_and_recycle_bin_restore_dispatch_realtime_broadcast_events(): void
    {
        Event::fake([SidebarIndicatorsUpdated::class]);

        $admin = $this->createUser('admin', 'admin.ws@example.test');
        $student = $this->createStudent('109500000004');
        Sanctum::actingAs($admin);

        // Create processing status -> admin system_status = 1
        $this->postJson('/api/statuses', [
            'name' => 'Queue Monitor',
            'description' => 'Checking workers',
        ])->assertStatus(201);

        Event::assertDispatched(SidebarIndicatorsUpdated::class, function (SidebarIndicatorsUpdated $event) {
            return $event->channelName === 'sidebar.admin'
                && ($event->indicators['system_status'] ?? null) === 1;
        });

        // Prune backups (6 -> keep 5 -> prunable becomes 0)
        for ($i = 1; $i <= 6; $i++) {
            $this->createBackupRecord($admin, $i);
        }

        $this->postJson('/api/backups/prune', ['keep_latest' => 5])->assertOk();

        Event::assertDispatched(SidebarIndicatorsUpdated::class, function (SidebarIndicatorsUpdated $event) {
            return $event->channelName === 'sidebar.admin'
                && ($event->indicators['backup'] ?? null) === 0;
        });

        // Prune old activity logs -> activity_logs prunable becomes 0
        $this->createLog($admin, 'Ancient audit entry', now()->subDays(45));

        $this->postJson('/api/activity-logs/prune')->assertOk();

        Event::assertDispatched(SidebarIndicatorsUpdated::class, function (SidebarIndicatorsUpdated $event) {
            return $event->channelName === 'sidebar.admin'
                && ($event->indicators['activity_logs'] ?? null) === 0;
        });

        // Restore an old trashed pending request -> dispatches BOTH admin & registrar channels
        $trashedReq = DocumentRequest::create([
            'student_id' => $student->id,
            'type' => 'Form 137',
            'status' => 'pending',
        ]);
        $this->softDeleteAt($trashedReq, now()->subDays(35));

        $this->postJson('/api/recycle-bin/restore', [
            'selections' => [
                ['id' => $trashedReq->id, 'type' => 'requests'],
            ],
        ])->assertOk();

        Event::assertDispatched(SidebarIndicatorsUpdated::class, function (SidebarIndicatorsUpdated $event) {
            return $event->channelName === 'sidebar.admin'
                && ($event->indicators['recycle_bin'] ?? null) === 0;
        });

        Event::assertDispatched(SidebarIndicatorsUpdated::class, function (SidebarIndicatorsUpdated $event) {
            return $event->channelName === 'sidebar.registrar'
                && ($event->indicators['requests'] ?? null) === 1;
        });
    }
}
