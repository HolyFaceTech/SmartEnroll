<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\EnrollmentSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EnrollmentSettingApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        CheckMaintenanceMode::syncCache(false);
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

    public function test_unauthenticated_users_cannot_access_settings_endpoints(): void
    {
        $this->getJson('/api/settings')->assertStatus(401);
        $this->postJson('/api/settings', [])->assertStatus(401);
        $this->putJson('/api/settings', [])->assertStatus(401);
        $this->deleteJson('/api/settings')->assertStatus(401);
    }

    public function test_all_portal_roles_can_read_settings_but_only_head_can_mutate(): void
    {
        EnrollmentSetting::create([
            'start_date' => '2026-06-01',
            'end_date' => '2026-07-15',
            'school_year' => '2026-2027',
            'term' => '1st',
        ]);

        $payload = [
            'start_date' => '2026-08-01',
            'end_date' => '2026-09-01',
            'school_year' => '2026-2027',
            'term' => '2nd',
        ];

        // Admin can read (200) but cannot create/update/delete (403)
        Sanctum::actingAs($this->createUser('admin', 'admin@example.test'));
        $this->getJson('/api/settings')
            ->assertStatus(200)
            ->assertJsonPath('school_year', '2026-2027');
        $this->postJson('/api/settings', $payload)->assertStatus(403);
        $this->putJson('/api/settings', $payload)->assertStatus(403);
        $this->deleteJson('/api/settings')->assertStatus(403);

        // Staff can read (200) but cannot create/update/delete (403)
        Sanctum::actingAs($this->createUser('staff', 'staff@example.test'));
        $this->getJson('/api/settings')
            ->assertStatus(200)
            ->assertJsonPath('term', '1st');
        $this->postJson('/api/settings', $payload)->assertStatus(403);
        $this->putJson('/api/settings', $payload)->assertStatus(403);
        $this->deleteJson('/api/settings')->assertStatus(403);
    }

    public function test_head_store_validates_creates_singleton_and_prevents_duplicates(): void
    {
        $head = $this->createUser('head', 'head@example.test');
        Sanctum::actingAs($head);

        // Invalid date range & invalid school_year format
        $this->postJson('/api/settings', [
            'start_date' => '2026-07-15',
            'end_date' => '2026-06-01',
            'school_year' => '2026/2027',
            'term' => '',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['end_date', 'school_year', 'term']);

        // Valid creation
        $this->postJson('/api/settings', [
            'start_date' => '2026-06-01',
            'end_date' => '2026-07-15',
            'school_year' => '2026-2027',
            'term' => '1st',
        ])
            ->assertStatus(201)
            ->assertJsonPath('message', 'Settings created successfully!')
            ->assertJsonPath('data.school_year', '2026-2027')
            ->assertJsonPath('data.term', '1st');

        $this->assertDatabaseCount('enrollment_settings', 1);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $head->id,
            'action' => 'create',
            'description' => 'Created enrollment schedule: SY 2026-2027 (1st Term)',
        ]);

        // Second store attempt rejected because singleton already exists
        $this->postJson('/api/settings', [
            'start_date' => '2026-08-01',
            'end_date' => '2026-09-01',
            'school_year' => '2026-2027',
            'term' => '2nd',
        ])
            ->assertStatus(400)
            ->assertJsonPath('message', 'Settings already exist. Please update instead.');
    }

    public function test_head_update_handles_missing_validates_and_updates_existing_setting(): void
    {
        $head = $this->createUser('head', 'head@example.test');
        Sanctum::actingAs($head);

        // No record yet -> 404
        $this->putJson('/api/settings', [
            'start_date' => '2026-06-01',
            'end_date' => '2026-07-15',
            'school_year' => '2026-2027',
            'term' => '1st',
        ])
            ->assertStatus(404)
            ->assertJsonPath('message', 'No settings found to update. Please create one first.');

        EnrollmentSetting::create([
            'start_date' => '2026-06-01',
            'end_date' => '2026-07-15',
            'school_year' => '2026-2027',
            'term' => '1st',
        ]);

        // Validation failure on update
        $this->putJson('/api/settings', [
            'start_date' => '2026-10-10',
            'end_date' => '2026-10-01',
            'school_year' => 'bad',
            'term' => '2nd',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['end_date', 'school_year']);

        // Valid update
        $this->putJson('/api/settings', [
            'start_date' => '2026-11-01',
            'end_date' => '2026-12-01',
            'school_year' => '2026-2027',
            'term' => '2nd',
        ])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Settings updated successfully!')
            ->assertJsonPath('data.term', '2nd');

        $this->assertDatabaseHas('enrollment_settings', [
            'school_year' => '2026-2027',
            'term' => '2nd',
        ]);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $head->id,
            'action' => 'update',
            'description' => 'Updated enrollment schedule: SY 2026-2027 (2nd Term)',
        ]);
    }

    public function test_head_destroy_removes_setting_logs_activity_and_returns_404_when_empty(): void
    {
        $head = $this->createUser('head', 'head@example.test');
        Sanctum::actingAs($head);

        // Empty table -> 404
        $this->deleteJson('/api/settings')
            ->assertStatus(404)
            ->assertJsonPath('message', 'Nothing to delete.');

        EnrollmentSetting::create([
            'start_date' => '2026-06-01',
            'end_date' => '2026-07-15',
            'school_year' => '2026-2027',
            'term' => '1st',
        ]);

        $this->deleteJson('/api/settings')
            ->assertStatus(200)
            ->assertJsonPath('message', 'Schedule removed successfully.');

        $this->assertDatabaseCount('enrollment_settings', 0);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $head->id,
            'action' => 'delete',
            'description' => 'Deleted enrollment schedule: SY 2026-2027 (1st Term)',
        ]);
    }
}
