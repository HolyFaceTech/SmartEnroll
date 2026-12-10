<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\ActivityLog;
use App\Models\Maintenance;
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
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RecycleBinApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        CheckMaintenanceMode::syncCache(false);
    }

    private function createUser(string $role, string $email, string $status = 'active'): User
    {
        return User::create([
            'first_name' => ucfirst($role),
            'last_name' => 'Tester',
            'email' => $email,
            'password' => Hash::make('Password!123'),
            'role' => $role,
            'status' => $status,
            'email_verified_at' => now(),
        ]);
    }

    private function createStudent(array $overrides = []): Student
    {
        $strand = $overrides['strand'] ?? Strand::first() ?? Strand::create([
            'code' => 'STEM',
            'description' => 'Science, Technology, Engineering, and Mathematics',
        ]);

        $section = array_key_exists('section', $overrides)
            ? $overrides['section']
            : (Section::where('strand_id', $strand->id)->first() ?? Section::create([
                'name' => 'STEM-11A',
                'strand_id' => $strand->id,
                'grade_level' => '11',
                'capacity' => 40,
            ]));

        $suffix = (string) rand(100000, 999999);

        $student = Student::create([
            'student_number' => $overrides['student_number'] ?? '26-'.$suffix,
            'lrn' => $overrides['lrn'] ?? '109200'.$suffix,
            'first_name' => $overrides['first_name'] ?? 'Juan',
            'last_name' => $overrides['last_name'] ?? 'Dela Cruz',
            'middle_name' => $overrides['middle_name'] ?? 'S.',
            'email' => $overrides['email'] ?? "student{$suffix}@example.test",
            'contact_number' => '09171234567',
            'status' => $overrides['status'] ?? 'pending',
        ]);

        $student->academic()->create([
            'current_school_attended' => 'San Jose National High School',
            'strand_id' => $overrides['strand_id'] ?? $strand->id,
            'section_id' => array_key_exists('section_id', $overrides) ? $overrides['section_id'] : $section?->id,
            'grade_level' => $overrides['grade_level'] ?? '11',
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
            'general_average' => 91.50,
        ]);

        return $student;
    }

    private function trashAt(Model $model, Carbon $deletedAt): void
    {
        $model->timestamps = false;
        $model->forceFill([
            'deleted_at' => $deletedAt,
        ])->saveQuietly();
    }

    public function test_unauthenticated_requests_are_rejected(): void
    {
        $this->getJson('/api/recycle-bin')->assertStatus(401);
        $this->postJson('/api/recycle-bin/restore', [])->assertStatus(401);
        $this->postJson('/api/recycle-bin/prune')->assertStatus(401);
        $this->deleteJson('/api/recycle-bin/force-delete', [])->assertStatus(401);
    }

    public function test_admin_can_view_all_eight_modules_and_retention_summary(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        $deletedAdmin = $this->createUser('admin', 'deleted.admin@example.test', 'inactive');
        $this->trashAt($deletedAdmin, now()->subDays(35));

        $strand = Strand::create(['code' => 'ABM', 'description' => 'Accountancy, Business, and Management']);
        $section = Section::create(['name' => 'ABM-11A', 'strand_id' => $strand->id, 'grade_level' => '11', 'capacity' => 40]);
        $subject = Subject::create(['code' => 'ABM-101', 'description' => 'Fundamentals of ABM', 'grade_level' => '11', 'term' => '1st', 'strand_id' => $strand->id]);
        $student = $this->createStudent(['strand' => $strand, 'section' => $section]);
        $docReq = DocumentRequest::create(['student_id' => $student->id, 'type' => 'Good Moral', 'purpose' => 'Scholarship', 'status' => 'pending']);
        $status = Status::create(['name' => 'DB Audit', 'description' => 'Routine database check', 'status' => 'done']);
        $log = ActivityLog::create(['user_id' => $admin->id, 'action' => 'login', 'description' => 'Admin login log', 'ip_address' => '127.0.0.1']);

        $this->trashAt($strand, now()->subDays(5));
        $this->trashAt($section, now()->subDays(10));
        $this->trashAt($subject, now()->subDays(15));
        $this->trashAt($student, now()->subDays(29));
        $this->trashAt($docReq, now()->subDays(31));
        $this->trashAt($status, now()->subDays(30)->subHour());
        $this->trashAt($log, now()->subDays(45));

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/recycle-bin?type=all&per_page=50');

        $response->assertOk()
            ->assertJsonPath('total', 8)
            ->assertJsonPath('summary.retention_days', 30)
            ->assertJsonPath('summary.total_trashed', 8)
            ->assertJsonPath('summary.prunable_count', 4);

        $categories = collect($response->json('data'))->pluck('item_category')->unique()->values()->all();

        foreach (['users', 'strands', 'sections', 'subjects', 'students', 'requests', 'statuses', 'activity_logs'] as $expectedCat) {
            $this->assertContains($expectedCat, $categories);
        }
    }

    public function test_head_and_staff_cannot_view_admin_users_statuses_or_activity_logs(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        $head = $this->createUser('head', 'head@example.test');
        $staff = $this->createUser('staff', 'staff@example.test');

        $deletedAdmin = $this->createUser('admin', 'old.admin@example.test', 'inactive');
        $deletedStaff = $this->createUser('staff', 'old.staff@example.test', 'inactive');
        $status = Status::create(['name' => 'Cache Flush', 'description' => 'System maintenance', 'status' => 'done']);
        $log = ActivityLog::create(['user_id' => $admin->id, 'action' => 'update', 'description' => 'System config change', 'ip_address' => '127.0.0.1']);

        $this->trashAt($deletedAdmin, now()->subDays(40));
        $this->trashAt($deletedStaff, now()->subDays(35));
        $this->trashAt($status, now()->subDays(40));
        $this->trashAt($log, now()->subDays(40));

        foreach ([$head, $staff] as $actor) {
            Sanctum::actingAs($actor);

            $allResponse = $this->getJson('/api/recycle-bin?type=all');
            $allResponse->assertOk()
                ->assertJsonPath('total', 1)
                ->assertJsonPath('summary.total_trashed', 1)
                ->assertJsonPath('summary.prunable_count', 1);

            $this->assertEquals($deletedStaff->id, $allResponse->json('data.0.id'));

            $usersResponse = $this->getJson('/api/recycle-bin?type=users');
            $usersResponse->assertOk()->assertJsonPath('total', 1);

            $this->getJson('/api/recycle-bin?type=statuses')->assertStatus(403);
            $this->getJson('/api/recycle-bin?type=activity_logs')->assertStatus(403);
            $this->getJson('/api/recycle-bin?type=maintenances')->assertStatus(403);
        }
    }

    public function test_staff_can_restore_allowed_items_but_cannot_force_delete_or_prune(): void
    {
        $staff = $this->createUser('staff', 'staff@example.test');
        $deletedAdmin = $this->createUser('admin', 'deleted.admin@example.test', 'inactive');
        $strand = Strand::create(['code' => 'HUMSS', 'description' => 'Humanities and Social Sciences']);
        $status = Status::create(['name' => 'Patch v2', 'description' => 'Security patch', 'status' => 'done']);

        $this->trashAt($deletedAdmin, now()->subDays(40));
        $this->trashAt($strand, now()->subDays(40));
        $this->trashAt($status, now()->subDays(40));

        Sanctum::actingAs($staff);

        $this->deleteJson('/api/recycle-bin/force-delete', [
            'selections' => [['id' => $strand->id, 'type' => 'strands']],
        ])->assertStatus(403);

        $this->postJson('/api/recycle-bin/prune')->assertStatus(403);

        $this->postJson('/api/recycle-bin/restore', [
            'selections' => [['id' => $deletedAdmin->id, 'type' => 'users']],
        ])->assertStatus(403);

        $this->postJson('/api/recycle-bin/restore', [
            'selections' => [['id' => $status->id, 'type' => 'statuses']],
        ])->assertStatus(403);

        $this->postJson('/api/recycle-bin/restore', [
            'selections' => [['id' => $strand->id, 'type' => 'strands']],
        ])->assertOk();

        $this->assertNotSoftDeleted('strands', ['id' => $strand->id]);
    }

    public function test_mixed_integer_and_uuid_bulk_restore_clears_strand_cache_and_logs_activity(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        $strand = Strand::create(['code' => 'ICT', 'description' => 'Information and Communications Technology']);
        $status = Status::create(['name' => 'Backup Check', 'description' => 'Verification task', 'status' => 'done']);
        $log = ActivityLog::create(['user_id' => $admin->id, 'action' => 'export_csv', 'description' => 'Exported logs', 'ip_address' => '127.0.0.1']);

        $this->trashAt($strand, now()->subDays(2));
        $this->trashAt($status, now()->subDays(2));
        $this->trashAt($log, now()->subDays(2));

        Cache::put('public_strands', ['stale'], 600);
        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/recycle-bin/restore', [
            'selections' => [
                ['id' => $strand->id, 'type' => 'strands'],
                ['id' => (int) $status->id, 'type' => 'statuses'],
                ['id' => (int) $log->id, 'type' => 'activity_logs'],
            ],
        ]);

        $response->assertOk();

        $this->assertNotSoftDeleted('strands', ['id' => $strand->id]);
        $this->assertNotSoftDeleted('statuses', ['id' => $status->id]);
        $this->assertNotSoftDeleted('activity_logs', ['id' => $log->id]);
        $this->assertFalse(Cache::has('public_strands'));

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'restore',
        ]);
    }

    public function test_smart_student_restore_handles_full_section_deleted_section_and_deleted_strand(): void
    {
        $head = $this->createUser('head', 'head@example.test');

        $activeStrand = Strand::create(['code' => 'STEM', 'description' => 'STEM Track']);
        $trashedStrand = Strand::create(['code' => 'TVL-HE', 'description' => 'Home Economics']);

        $fullSection = Section::create([
            'name' => 'Full-11A',
            'strand_id' => $activeStrand->id,
            'grade_level' => '11',
            'capacity' => 1,
        ]);
        $trashedSection = Section::create([
            'name' => 'Removed-11B',
            'strand_id' => $activeStrand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);

        $this->createStudent([
            'lrn' => '109200000001',
            'status' => 'enrolled',
            'strand' => $activeStrand,
            'section' => $fullSection,
        ]);

        $demoteStudent = $this->createStudent([
            'lrn' => '109200000002',
            'status' => 'enrolled',
            'strand' => $activeStrand,
            'section' => $fullSection,
        ]);
        $orphanSectionStudent = $this->createStudent([
            'lrn' => '109200000003',
            'status' => 'enrolled',
            'strand' => $activeStrand,
            'section' => $trashedSection,
        ]);
        $orphanStrandStudent = $this->createStudent([
            'lrn' => '109200000004',
            'status' => 'enrolled',
            'strand' => $trashedStrand,
            'section' => null,
            'section_id' => null,
        ]);

        $this->trashAt($trashedSection, now()->subDays(3));
        $this->trashAt($trashedStrand, now()->subDays(3));
        $this->trashAt($demoteStudent, now()->subDays(2));
        $this->trashAt($orphanSectionStudent, now()->subDays(2));
        $this->trashAt($orphanStrandStudent, now()->subDays(2));

        Sanctum::actingAs($head);

        $this->postJson('/api/recycle-bin/restore', [
            'selections' => [
                ['id' => $demoteStudent->id, 'type' => 'students'],
                ['id' => $orphanSectionStudent->id, 'type' => 'students'],
                ['id' => $orphanStrandStudent->id, 'type' => 'students'],
            ],
        ])->assertOk();

        $demoteStudent->refresh();
        $this->assertNull($demoteStudent->deleted_at);
        $this->assertEquals('pending', $demoteStudent->status);

        $orphanSectionStudent->refresh()->load('academic');
        $this->assertEquals('pending', $orphanSectionStudent->status);
        $this->assertNull($orphanSectionStudent->academic->section_id);
        $this->assertEquals($activeStrand->id, $orphanSectionStudent->academic->strand_id);

        $orphanStrandStudent->refresh()->load('academic');
        $this->assertEquals('pending', $orphanStrandStudent->status);
        $this->assertNull($orphanStrandStudent->academic->strand_id);
        $this->assertNull($orphanStrandStudent->academic->section_id);
    }

    public function test_force_delete_cleans_student_directory_and_blocks_head_from_admin_scope(): void
    {
        Storage::fake('public');

        $admin = $this->createUser('admin', 'admin@example.test');
        $head = $this->createUser('head', 'head@example.test');
        $deletedAdmin = $this->createUser('admin', 'secret.admin@example.test', 'inactive');
        $status = Status::create(['name' => 'Protected Status', 'description' => 'Admin only', 'status' => 'done']);

        $student = $this->createStudent(['lrn' => '109288000001']);
        Storage::disk('public')->put('students/109288000001/psa.pdf', 'dummy-pdf-content');

        $this->trashAt($deletedAdmin, now()->subDays(10));
        $this->trashAt($status, now()->subDays(10));
        $this->trashAt($student, now()->subDays(10));

        Sanctum::actingAs($head);
        $this->deleteJson('/api/recycle-bin/force-delete', [
            'selections' => [['id' => $deletedAdmin->id, 'type' => 'users']],
        ])->assertStatus(403);

        $this->deleteJson('/api/recycle-bin/force-delete', [
            'selections' => [['id' => (int) $status->id, 'type' => 'statuses']],
        ])->assertStatus(403);

        Sanctum::actingAs($admin);
        $this->deleteJson('/api/recycle-bin/force-delete', [
            'selections' => [['id' => $student->id, 'type' => 'students']],
        ])->assertOk();

        $this->assertDatabaseMissing('students', ['id' => $student->id]);
        Storage::disk('public')->assertMissing('students/109288000001/psa.pdf');
        $this->assertFalse(Storage::disk('public')->directoryExists('students/109288000001'));
    }

    public function test_prune_enforces_30_day_cutoff_disk_cleanup_and_role_isolation(): void
    {
        Storage::fake('public');

        $admin = $this->createUser('admin', 'admin@example.test');
        $head = $this->createUser('head', 'head@example.test');

        $freshStudent = $this->createStudent(['lrn' => '109277000029']);
        Storage::disk('public')->put('students/109277000029/psa.pdf', 'keep-me');
        $this->trashAt($freshStudent, now()->subDays(29));

        $oldStudent = $this->createStudent(['lrn' => '109277000035']);
        Storage::disk('public')->put('students/109277000035/psa.pdf', 'delete-me');
        $this->trashAt($oldStudent, now()->subDays(35));

        $oldStrand = Strand::create(['code' => 'ARTS-OLD', 'description' => 'Arts and Design']);
        $this->trashAt($oldStrand, now()->subDays(32));
        Cache::put('public_strands', ['cached'], 600);

        $oldAdmin = $this->createUser('admin', 'old.admin@example.test', 'inactive');
        $oldStatus = Status::create(['name' => 'Old Incident', 'description' => 'Resolved incident', 'status' => 'done']);
        $oldLog = ActivityLog::create(['user_id' => $admin->id, 'action' => 'login', 'description' => 'Legacy log', 'ip_address' => '127.0.0.1']);

        $this->trashAt($oldAdmin, now()->subDays(40));
        $this->trashAt($oldStatus, now()->subDays(40));
        $this->trashAt($oldLog, now()->subDays(40));

        Sanctum::actingAs($head);
        $this->postJson('/api/recycle-bin/prune')
            ->assertOk()
            ->assertJsonPath('pruned_count', 2);

        $this->assertDatabaseMissing('students', ['id' => $oldStudent->id]);
        $this->assertDatabaseMissing('strands', ['id' => $oldStrand->id]);
        $this->assertFalse(Storage::disk('public')->directoryExists('students/109277000035'));
        $this->assertFalse(Cache::has('public_strands'));

        $this->assertSoftDeleted('students', ['id' => $freshStudent->id]);
        Storage::disk('public')->assertExists('students/109277000029/psa.pdf');
        $this->assertSoftDeleted('users', ['id' => $oldAdmin->id]);
        $this->assertSoftDeleted('statuses', ['id' => $oldStatus->id]);
        $this->assertSoftDeleted('activity_logs', ['id' => $oldLog->id]);

        Sanctum::actingAs($admin);
        $this->postJson('/api/recycle-bin/prune')
            ->assertOk()
            ->assertJsonPath('pruned_count', 3);

        $this->assertDatabaseMissing('users', ['id' => $oldAdmin->id]);
        $this->assertDatabaseMissing('statuses', ['id' => $oldStatus->id]);
        $this->assertDatabaseMissing('activity_logs', ['id' => $oldLog->id]);

        $this->assertSoftDeleted('students', ['id' => $freshStudent->id]);
        Storage::disk('public')->assertExists('students/109277000029/psa.pdf');
    }

    public function test_bulk_actions_enforce_50_item_limit(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        Sanctum::actingAs($admin);

        $selections = [];
        for ($i = 1; $i <= 51; $i++) {
            $selections[] = ['id' => $i, 'type' => 'statuses'];
        }

        $this->postJson('/api/recycle-bin/restore', ['selections' => $selections])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['selections']);

        $this->deleteJson('/api/recycle-bin/force-delete', ['selections' => $selections])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['selections']);
    }

    public function test_maintenance_mode_blocks_head_and_staff_but_allows_admin(): void
    {
        Maintenance::create(['is_enabled' => true]);
        CheckMaintenanceMode::syncCache(true, now());

        $admin = $this->createUser('admin', 'admin@example.test');
        $head = $this->createUser('head', 'head@example.test');
        $staff = $this->createUser('staff', 'staff@example.test');

        Sanctum::actingAs($head);
        $this->getJson('/api/recycle-bin')->assertStatus(503);

        Sanctum::actingAs($staff);
        $this->getJson('/api/recycle-bin')->assertStatus(503);

        Sanctum::actingAs($admin);
        $this->getJson('/api/recycle-bin')->assertOk();
    }
}
