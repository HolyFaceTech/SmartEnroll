<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\ActivityLog;
use App\Models\EnrollmentSetting;
use App\Models\Maintenance;
use App\Models\Request as DocumentRequest;
use App\Models\Section;
use App\Models\Status;
use App\Models\Strand;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardApiTest extends TestCase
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

    private function seedAcademicFixture(): array
    {
        EnrollmentSetting::create([
            'start_date' => now()->subDays(10)->format('Y-m-d'),
            'end_date' => now()->addDays(20)->format('Y-m-d'),
            'school_year' => '2026-2027',
            'term' => '1st',
        ]);

        $stem = Strand::create(['code' => 'STEM', 'description' => 'Science, Tech, Engineering, Math']);
        $section = Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $stem->id,
            'grade_level' => '11',
            'capacity' => 2,
        ]);

        $enrolled = Student::create([
            'student_number' => '26-00001',
            'lrn' => '100000000001',
            'first_name' => 'Juan',
            'last_name' => 'Dela Cruz',
            'email' => 'juan@example.test',
            'contact_number' => '09171234567',
            'status' => 'enrolled',
        ]);
        $enrolled->profile()->create([
            'date_of_birth' => '2009-05-10',
            'gender' => 'Male',
            'place_of_birth' => 'Manila',
            'citizenship' => 'Filipino',
            'civil_status' => 'Single',
            'religion' => 'Catholic',
            'home_address' => 'San Jose',
        ]);
        $enrolled->academic()->create([
            'current_school_attended' => 'San Jose National High School',
            'strand_id' => $stem->id,
            'section_id' => $section->id,
            'grade_level' => '11',
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
            'general_average' => 92.50,
        ]);
        $enrolled->requirement()->create(['hard_copies' => []]);

        // Soft-deleted student MUST NOT be counted in active KPIs
        $deleted = Student::create([
            'lrn' => '100000000002',
            'first_name' => 'Deleted',
            'last_name' => 'Student',
            'email' => 'deleted@example.test',
            'contact_number' => '09171234568',
            'status' => 'enrolled',
        ]);
        $deleted->academic()->create([
            'strand_id' => $stem->id,
            'section_id' => $section->id,
            'grade_level' => '11',
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Modular',
        ]);
        $deleted->delete();

        DocumentRequest::create([
            'student_id' => $enrolled->id,
            'type' => 'Good Moral',
            'purpose' => 'Scholarship',
            'status' => 'pending',
        ]);

        return compact('stem', 'section', 'enrolled', 'deleted');
    }

    public function test_unauthenticated_request_is_rejected(): void
    {
        $this->getJson('/api/dashboard/overview')->assertStatus(401);
        $this->getJson('/api/dashboard/meta')->assertStatus(401);
    }

    public function test_staff_receives_only_shared_tier_and_personal_activity_logs(): void
    {
        $this->seedAcademicFixture();
        $admin = $this->createUser('admin', 'admin@example.test');
        $staff = $this->createUser('staff', 'staff@example.test');

        ActivityLog::create(['user_id' => $admin->id, 'action' => 'login', 'description' => 'Admin secret login']);
        ActivityLog::create(['user_id' => $staff->id, 'action' => 'update', 'description' => 'Staff personal action']);

        Sanctum::actingAs($staff);

        $response = $this->getJson('/api/dashboard/overview?school_year=2026-2027');

        $response->assertOk()
            ->assertJsonPath('meta.role', 'staff')
            ->assertJsonPath('shared.kpis.enrolled.count', 1)
            ->assertJsonPath('shared.kpis.document_requests.pending_backlog', 1)
            ->assertJsonMissingPath('management')
            ->assertJsonMissingPath('system_governance');

        $activities = $response->json('shared.recent_activity');
        $this->assertCount(1, $activities);
        $this->assertEquals('Staff personal action', $activities[0]['description']);
    }

    public function test_head_receives_management_tier_without_admin_accounts_or_system_governance(): void
    {
        $this->seedAcademicFixture();
        $admin = $this->createUser('admin', 'admin@example.test');
        $head = $this->createUser('head', 'head@example.test');
        $staff = $this->createUser('staff', 'staff@example.test');

        ActivityLog::create(['user_id' => $admin->id, 'action' => 'create', 'description' => 'Admin action']);
        ActivityLog::create(['user_id' => $staff->id, 'action' => 'create', 'description' => 'Staff action']);

        Sanctum::actingAs($head);

        $response = $this->getJson('/api/dashboard/overview?school_year=2026-2027');

        $response->assertOk()
            ->assertJsonPath('meta.role', 'head')
            ->assertJsonPath('management.user_audit.scope', 'head_and_staff')
            ->assertJsonPath('management.user_audit.total', 2)
            ->assertJsonMissingPath('management.user_audit.by_role.admin')
            ->assertJsonMissingPath('system_governance');

        $productivityRoles = array_column($response->json('management.staff_productivity'), 'role');
        $this->assertNotContains('admin', $productivityRoles);
    }

    public function test_admin_receives_all_three_tiers_including_recycle_bin_and_global_logs(): void
    {
        $this->seedAcademicFixture();
        $admin = $this->createUser('admin', 'admin@example.test');
        $staff = $this->createUser('staff', 'staff@example.test');

        Status::create(['name' => 'DB Upgrade', 'description' => 'Running', 'status' => 'processing']);
        ActivityLog::create(['user_id' => $staff->id, 'action' => 'update', 'description' => 'Staff action']);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/dashboard/overview?school_year=2026-2027');

        $response->assertOk()
            ->assertJsonPath('meta.role', 'admin')
            ->assertJsonPath('management.user_audit.scope', 'all')
            ->assertJsonPath('management.user_audit.by_role.admin', 1)
            ->assertJsonPath('system_governance.maintenance.processing_statuses_count', 1)
            ->assertJsonPath('system_governance.recycle_bin.total_trashed', 1);
    }

    public function test_empty_school_year_handles_zero_division_and_validation_rejects_bad_params(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        Sanctum::actingAs($admin);

        $this->getJson('/api/dashboard/overview?school_year=2030-2031')
            ->assertOk()
            ->assertJsonPath('shared.kpis.total_students_in_scope', 0)
            ->assertJsonPath('shared.kpis.enrolled.rate_pct', 0)
            ->assertJsonPath('shared.kpis.section_capacity.utilization_pct', 0);

        $this->getJson('/api/dashboard/overview?school_year=invalid')
            ->assertStatus(422);

        $this->getJson('/api/dashboard/overview?start_date=2025-01-01&end_date=2026-12-31')
            ->assertStatus(422);
    }

    public function test_maintenance_mode_blocks_staff_but_allows_admin(): void
    {
        Maintenance::create(['is_enabled' => true]);
        CheckMaintenanceMode::syncCache(true, now());

        $admin = $this->createUser('admin', 'admin@example.test');
        $staff = $this->createUser('staff', 'staff@example.test');

        Sanctum::actingAs($staff);
        $this->getJson('/api/dashboard/overview')->assertStatus(503);

        Sanctum::actingAs($admin);
        $this->getJson('/api/dashboard/overview')->assertOk();
    }

    public function test_dashboard_cache_invalidates_automatically_when_new_student_is_created(): void
    {
        $fixture = $this->seedAcademicFixture();
        $staff = $this->createUser('staff', 'staff@example.test');
        Sanctum::actingAs($staff);

        // 1st call: cold cache
        $this->getJson('/api/dashboard/overview?school_year=2026-2027')
            ->assertOk()
            ->assertJsonPath('meta.cached', false)
            ->assertJsonPath('shared.kpis.pending_applications.pending', 0);

        // 2nd call: cache hit
        $this->getJson('/api/dashboard/overview?school_year=2026-2027')
            ->assertOk()
            ->assertJsonPath('meta.cached', true);

        // Simulate public freshman submission -> triggers Student::created cache bump
        $newStudent = Student::create([
            'lrn' => '100000000099',
            'first_name' => 'Maria',
            'last_name' => 'Santos',
            'email' => 'maria@example.test',
            'contact_number' => '09179999999',
            'status' => 'pending',
        ]);
        $newStudent->academic()->create([
            'strand_id' => $fixture['stem']->id,
            'grade_level' => '11',
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
        ]);

        // 3rd call: must immediately reflect new pending count (cache miss)
        $this->getJson('/api/dashboard/overview?school_year=2026-2027')
            ->assertOk()
            ->assertJsonPath('meta.cached', false)
            ->assertJsonPath('shared.kpis.pending_applications.pending', 1);
    }

    public function test_legacy_admin_analytics_route_is_removed(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/analytics')->assertStatus(404);
    }
}
