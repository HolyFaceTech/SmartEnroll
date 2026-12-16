<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\Status;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StatusApiTest extends TestCase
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

    public function test_status_endpoints_enforce_authentication_and_admin_only_rbac(): void
    {
        $status = Status::create([
            'name' => 'DB Backup',
            'description' => 'Running nightly dump',
            'status' => 'processing',
        ]);

        // Unauthenticated -> 401
        $this->getJson('/api/statuses')->assertStatus(401);
        $this->postJson('/api/statuses', [])->assertStatus(401);
        $this->putJson("/api/statuses/{$status->id}", [])->assertStatus(401);
        $this->putJson("/api/statuses/{$status->id}/status", [])->assertStatus(401);
        $this->deleteJson("/api/statuses/{$status->id}")->assertStatus(401);
        $this->postJson('/api/statuses/bulk-delete', ['ids' => [$status->id]])->assertStatus(401);

        // Head & Staff -> 403
        foreach (['head', 'staff'] as $role) {
            Sanctum::actingAs($this->createUser($role, "{$role}@example.test"));

            $this->getJson('/api/statuses')->assertStatus(403);
            $this->postJson('/api/statuses', ['name' => 'New', 'description' => 'Desc'])->assertStatus(403);
            $this->putJson("/api/statuses/{$status->id}", ['name' => 'Edit', 'description' => 'Desc'])->assertStatus(403);
            $this->putJson("/api/statuses/{$status->id}/status", ['status' => 'done'])->assertStatus(403);
            $this->deleteJson("/api/statuses/{$status->id}")->assertStatus(403);
            $this->postJson('/api/statuses/bulk-delete', ['ids' => [$status->id]])->assertStatus(403);
        }
    }

    public function test_admin_can_list_and_search_statuses(): void
    {
        Status::create([
            'name' => 'Database Upgrade',
            'description' => 'Upgrading MariaDB engine',
            'status' => 'processing',
        ]);
        Status::create([
            'name' => 'SSL Renewal',
            'description' => 'Renewing TLS certificates',
            'status' => 'done',
            'done_at' => now(),
        ]);

        Sanctum::actingAs($this->createUser('admin', 'admin@example.test'));

        $this->getJson('/api/statuses')
            ->assertStatus(200)
            ->assertJsonPath('total', 2);

        $this->getJson('/api/statuses?search=MariaDB')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.name', 'Database Upgrade');
    }

    public function test_admin_can_create_and_update_statuses(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        Sanctum::actingAs($admin);

        // Store validation
        $this->postJson('/api/statuses', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'description']);

        // Store valid status (defaults to processing)
        $this->postJson('/api/statuses', [
            'name' => 'Cache Rebuild',
            'description' => 'Rebuilding route and config caches',
        ])
            ->assertStatus(201)
            ->assertJsonPath('message', 'System status successfully created!');

        $status = Status::where('name', 'Cache Rebuild')->firstOrFail();
        $this->assertSame('processing', $status->status);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'create',
            'description' => 'Created system status: Cache Rebuild',
        ]);

        // Update missing -> 404
        $this->putJson('/api/statuses/999999', [
            'name' => 'Missing',
            'description' => 'Missing',
        ])->assertStatus(404);

        // No-change update
        $this->putJson("/api/statuses/{$status->id}", [
            'name' => 'Cache Rebuild',
            'description' => 'Rebuilding route and config caches',
        ])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Saved successfully (No changes were made).');

        // Real update
        $this->putJson("/api/statuses/{$status->id}", [
            'name' => 'Cache & View Rebuild',
            'description' => 'Rebuilding all Laravel caches',
        ])
            ->assertStatus(200)
            ->assertJsonPath('message', 'System status successfully updated!');

        $this->assertDatabaseHas('statuses', [
            'id' => $status->id,
            'name' => 'Cache & View Rebuild',
        ]);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'update',
            'description' => 'Updated system status: Cache & View Rebuild',
        ]);
    }

    public function test_admin_can_transition_and_reset_status_states(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        $status = Status::create([
            'name' => 'Index Migration',
            'description' => 'Adding analytics indexes',
            'status' => 'processing',
        ]);

        Sanctum::actingAs($admin);

        // Invalid status value -> 422
        $this->putJson("/api/statuses/{$status->id}/status", ['status' => 'invalid'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['status']);

        // Missing record -> 404
        $this->putJson('/api/statuses/999999/status', ['status' => 'done'])
            ->assertStatus(404);

        // Mark as done -> sets done_at & previous_status
        $this->putJson("/api/statuses/{$status->id}/status", ['status' => 'done'])
            ->assertStatus(200)
            ->assertJsonPath('new_status', 'done');

        $status->refresh();
        $this->assertSame('done', $status->status);
        $this->assertSame('processing', $status->previous_status);
        $this->assertNotNull($status->done_at);

        // Reset -> reverts to previous_status (processing) and clears done_at
        $this->putJson("/api/statuses/{$status->id}/status", ['status' => 'reset'])
            ->assertStatus(200)
            ->assertJsonPath('new_status', 'processing');

        $status->refresh();
        $this->assertSame('processing', $status->status);
        $this->assertNull($status->previous_status);
        $this->assertNull($status->done_at);
    }

    public function test_admin_can_single_delete_and_bulk_delete_statuses(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        $s1 = Status::create(['name' => 'Task 1', 'description' => 'Desc 1', 'status' => 'processing']);
        $s2 = Status::create(['name' => 'Task 2', 'description' => 'Desc 2', 'status' => 'processing']);
        $s3 = Status::create(['name' => 'Task 3', 'description' => 'Desc 3', 'status' => 'done']);

        Sanctum::actingAs($admin);

        // Single delete missing -> 404
        $this->deleteJson('/api/statuses/999999')->assertStatus(404);

        // Single delete s1
        $this->deleteJson("/api/statuses/{$s1->id}")
            ->assertStatus(200)
            ->assertJsonPath('message', 'System status has been successfully deleted.');
        $this->assertSoftDeleted('statuses', ['id' => $s1->id]);

        // Bulk delete s2 & s3
        $this->postJson('/api/statuses/bulk-delete', ['ids' => [$s2->id, $s3->id]])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully deleted 2 selected statuses.');

        $this->assertSoftDeleted('statuses', ['id' => $s2->id]);
        $this->assertSoftDeleted('statuses', ['id' => $s3->id]);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'bulk_delete',
            'description' => 'Bulk deleted 2 system status(es)',
        ]);
    }
}
