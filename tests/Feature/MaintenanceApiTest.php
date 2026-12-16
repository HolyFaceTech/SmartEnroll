<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\Maintenance;
use App\Models\Status;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MaintenanceApiTest extends TestCase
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

    private function createStatus(string $name, string $status = 'processing', ?Carbon $createdAt = null): Status
    {
        $record = Status::create([
            'name' => $name,
            'status' => $status,
            'description' => "Details for {$name}",
        ]);

        if ($createdAt) {
            $record->timestamps = false;
            $record->forceFill([
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ])->saveQuietly();
        }

        return $record;
    }

    public function test_public_maintenance_status_returns_disabled_payload_when_off(): void
    {
        $this->createStatus('Pending Update', 'processing');

        $this->getJson('/api/public/maintenance-status')
            ->assertStatus(200)
            ->assertJson([
                'is_enabled' => false,
                'started_at' => null,
                'elapsed_ms' => 0,
                'statuses' => [],
                'pagination' => [
                    'current_page' => 1,
                    'last_page' => 1,
                    'per_page' => 3,
                    'total' => 0,
                    'has_more' => false,
                ],
            ]);
    }

    public function test_public_maintenance_status_returns_oldest_first_paginated_processing_statuses_when_enabled(): void
    {
        $startedAt = now()->subMinutes(15);
        Maintenance::create(['is_enabled' => true]);
        CheckMaintenanceMode::syncCache(true, $startedAt);

        $oldest = $this->createStatus('Step 1: Database Migration', 'processing', now()->subMinutes(30));
        $middle = $this->createStatus('Step 2: Cache Rebuild', 'processing', now()->subMinutes(20));
        $newest = $this->createStatus('Step 3: Health Check', 'processing', now()->subMinutes(10));

        // Done and soft-deleted statuses must NOT appear publicly
        $this->createStatus('Completed Task', 'done', now()->subMinutes(40));
        $trashed = $this->createStatus('Deleted Task', 'processing', now()->subMinutes(50));
        $trashed->delete();

        $page1 = $this->getJson('/api/public/maintenance-status?page=1&per_page=2')
            ->assertStatus(200)
            ->assertJsonPath('is_enabled', true)
            ->assertJsonPath('pagination.current_page', 1)
            ->assertJsonPath('pagination.last_page', 2)
            ->assertJsonPath('pagination.per_page', 2)
            ->assertJsonPath('pagination.total', 3)
            ->assertJsonPath('pagination.has_more', true);

        $this->assertGreaterThanOrEqual(0, $page1->json('elapsed_ms'));
        $this->assertSame(
            [$oldest->id, $middle->id],
            array_column($page1->json('statuses'), 'id')
        );

        $page2 = $this->getJson('/api/public/maintenance-status?page=2&per_page=2')
            ->assertStatus(200)
            ->assertJsonPath('pagination.current_page', 2)
            ->assertJsonPath('pagination.has_more', false);

        $this->assertSame(
            [$newest->id],
            array_column($page2->json('statuses'), 'id')
        );
    }

    public function test_admin_only_rbac_is_enforced_on_maintenance_management_endpoints(): void
    {
        // Unauthenticated
        $this->getJson('/api/maintenance')->assertStatus(401);
        $this->putJson('/api/maintenance', ['is_enabled' => true])->assertStatus(401);

        // Head
        Sanctum::actingAs($this->createUser('head', 'head@example.test'));
        $this->getJson('/api/maintenance')->assertStatus(403);
        $this->putJson('/api/maintenance', ['is_enabled' => true])->assertStatus(403);

        // Staff
        Sanctum::actingAs($this->createUser('staff', 'staff@example.test'));
        $this->getJson('/api/maintenance')->assertStatus(403);
        $this->putJson('/api/maintenance', ['is_enabled' => true])->assertStatus(403);
    }

    public function test_admin_index_returns_current_state_and_active_processing_count(): void
    {
        Maintenance::create(['is_enabled' => false]);
        $this->createStatus('Active Task A', 'processing');
        $this->createStatus('Active Task B', 'processing');
        $this->createStatus('Finished Task', 'done');

        Sanctum::actingAs($this->createUser('admin', 'admin@example.test'));

        $this->getJson('/api/maintenance')
            ->assertStatus(200)
            ->assertJsonPath('is_enabled', false)
            ->assertJsonPath('active_statuses_count', 2);
    }

    public function test_toggle_maintenance_validates_payload_and_requires_processing_status_to_enable(): void
    {
        Maintenance::create(['is_enabled' => false]);
        Sanctum::actingAs($this->createUser('admin', 'admin@example.test'));

        // Validation error
        $this->putJson('/api/maintenance', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['is_enabled']);

        // Only a "done" status exists -> cannot activate
        $this->createStatus('Old Completed Task', 'done');

        $this->putJson('/api/maintenance', ['is_enabled' => true])
            ->assertStatus(422)
            ->assertJsonPath('is_enabled', false)
            ->assertJsonPath('active_statuses_count', 0);

        $this->assertFalse(CheckMaintenanceMode::isEnabled());
    }

    public function test_admin_enabling_maintenance_revokes_head_and_staff_tokens_but_keeps_admin_tokens(): void
    {
        Maintenance::create(['is_enabled' => false]);
        $this->createStatus('Server Upgrade', 'processing');

        $admin = $this->createUser('admin', 'admin@example.test');
        $head = $this->createUser('head', 'head@example.test');
        $staff = $this->createUser('staff', 'staff@example.test');

        $adminToken = $admin->createToken('admin_session')->plainTextToken;
        $head->createToken('head_session');
        $staff->createToken('staff_session');

        $this->assertDatabaseCount('personal_access_tokens', 3);

        $this->withToken($adminToken)
            ->putJson('/api/maintenance', ['is_enabled' => true])
            ->assertStatus(200)
            ->assertJsonPath('is_enabled', true)
            ->assertJsonPath('revoked_sessions', 2);

        $this->assertTrue(CheckMaintenanceMode::isEnabled());
        $this->assertSame(1, $admin->tokens()->count());
        $this->assertSame(0, $head->tokens()->count());
        $this->assertSame(0, $staff->tokens()->count());
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'maintenance',
        ]);
    }

    public function test_toggle_maintenance_returns_conflict_when_already_in_target_state(): void
    {
        Maintenance::create(['is_enabled' => false]);
        $this->createStatus('Routine Patch', 'processing');

        Sanctum::actingAs($this->createUser('admin', 'admin@example.test'));

        // Already disabled -> 409
        $this->putJson('/api/maintenance', ['is_enabled' => false])
            ->assertStatus(409)
            ->assertJsonPath('is_enabled', false);

        // Enable -> 200
        $this->putJson('/api/maintenance', ['is_enabled' => true])
            ->assertStatus(200)
            ->assertJsonPath('is_enabled', true);

        // Already enabled -> 409
        $this->putJson('/api/maintenance', ['is_enabled' => true])
            ->assertStatus(409)
            ->assertJsonPath('is_enabled', true);
    }

    public function test_admin_can_disable_maintenance_and_sync_cache(): void
    {
        Maintenance::create(['is_enabled' => true]);
        CheckMaintenanceMode::syncCache(true, now()->subMinutes(5));

        $admin = $this->createUser('admin', 'admin@example.test');
        Sanctum::actingAs($admin);

        $this->putJson('/api/maintenance', ['is_enabled' => false])
            ->assertStatus(200)
            ->assertJsonPath('is_enabled', false)
            ->assertJsonPath('revoked_sessions', 0);

        $this->assertFalse(CheckMaintenanceMode::isEnabled());
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'maintenance',
            'description' => 'Disabled maintenance mode',
        ]);
    }

    public function test_maintenance_middleware_blocks_public_and_non_admin_portal_while_allowing_exempt_and_admin_routes(): void
    {
        Maintenance::create(['is_enabled' => true]);
        CheckMaintenanceMode::syncCache(true, now());

        // Exempt public read endpoints stay accessible
        $this->getJson('/api/public/maintenance-status')->assertStatus(200);
        $this->getJson('/api/public/settings')->assertStatus(200);
        $this->getJson('/api/public/strands')->assertStatus(200);

        // Public endpoints under maintenance middleware are blocked (503)
        $this->postJson('/api/public/check-lrn', ['lrn' => '100000000001'])
            ->assertStatus(503)
            ->assertJsonPath('maintenance', true)
            ->assertJsonPath('force_logout', true);

        // Non-admin authenticated user is blocked from portal routes (503)
        $staff = $this->createUser('staff', 'staff@example.test');
        $staffToken = $staff->createToken('staff_session')->plainTextToken;

        $this->withToken($staffToken)
            ->getJson('/api/user')
            ->assertStatus(503)
            ->assertJsonPath('maintenance', true)
            ->assertJsonPath('force_logout', true);

        // Logout remains exempt from maintenance middleware
        $this->withToken($staffToken)
            ->postJson('/api/logout')
            ->assertStatus(200);

        // Admin bypasses maintenance middleware on portal routes
        app('auth')->forgetGuards();
        $admin = $this->createUser('admin', 'admin@example.test');
        Sanctum::actingAs($admin);

        $this->getJson('/api/user')
            ->assertStatus(200)
            ->assertJsonPath('id', $admin->id);

        $this->getJson('/api/maintenance')
            ->assertStatus(200)
            ->assertJsonPath('is_enabled', true);
    }
}
