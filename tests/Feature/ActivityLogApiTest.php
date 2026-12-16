<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\ActivityLog;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ActivityLogApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        CheckMaintenanceMode::syncCache(false);
    }

    private function createUser(string $role, string $email, string $firstName = 'User'): User
    {
        return User::create([
            'first_name' => $firstName,
            'last_name' => ucfirst($role),
            'email' => $email,
            'password' => Hash::make('Password!123'),
            'role' => $role,
            'status' => 'active',
            'email_verified_at' => now(),
        ]);
    }

    private function createLog(?User $user, string $action, string $description, ?Carbon $createdAt = null): ActivityLog
    {
        $log = ActivityLog::create([
            'user_id' => $user?->id,
            'action' => $action,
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

    public function test_unauthenticated_and_non_admin_mutations_are_rejected(): void
    {
        $this->getJson('/api/activity-logs')->assertStatus(401);
        $this->postJson('/api/activity-logs/export-csv', [])->assertStatus(401);
        $this->postJson('/api/activity-logs/bulk-delete', [])->assertStatus(401);
        $this->postJson('/api/activity-logs/prune')->assertStatus(401);

        foreach (['head', 'staff'] as $role) {
            Sanctum::actingAs($this->createUser($role, "{$role}@example.test"));

            $this->postJson('/api/activity-logs/export-csv', [
                'start_date' => '2026-01-01',
                'end_date' => '2026-12-31',
            ])->assertStatus(403);

            $this->postJson('/api/activity-logs/bulk-delete', [
                'start_date' => '2026-01-01',
                'end_date' => '2026-12-31',
            ])->assertStatus(403);

            $this->postJson('/api/activity-logs/prune')->assertStatus(403);
        }
    }

    public function test_index_scopes_logs_by_role_supports_filters_and_computes_retention_summary(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test', 'Alice');
        $head = $this->createUser('head', 'head@example.test', 'Bob');
        $staff = $this->createUser('staff', 'staff@example.test', 'Charlie');

        $this->createLog($admin, 'login', 'Admin signed in', now()->subDays(2));
        $this->createLog($head, 'create', 'Head created schedule', now()->subDays(5));
        $this->createLog($staff, 'update', 'Staff updated student', now()->subDays(35));
        $this->createLog(null, 'delete', 'Orphaned system event', now()->subDays(40));

        // Staff sees ONLY their own logs and null summary
        Sanctum::actingAs($staff);
        $this->getJson('/api/activity-logs')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('summary', null)
            ->assertJsonPath('data.0.user_id', $staff->id)
            ->assertJsonPath('data.0.is_prunable', true);

        // Head sees ONLY their own logs and null summary
        Sanctum::actingAs($head);
        $this->getJson('/api/activity-logs')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('summary', null)
            ->assertJsonPath('data.0.action', 'create');

        // Admin sees all 4 logs + global retention summary (2 logs >= 30 days old)
        Sanctum::actingAs($admin);
        $this->getJson('/api/activity-logs')
            ->assertStatus(200)
            ->assertJsonPath('total', 4)
            ->assertJsonPath('summary.retention_days', 30)
            ->assertJsonPath('summary.total_logs', 4)
            ->assertJsonPath('summary.prunable_count', 2);

        // Filter by role
        $this->getJson('/api/activity-logs?role=head')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.action', 'create');

        // Filter by action
        $this->getJson('/api/activity-logs?action=login')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.user_id', $admin->id);

        // Search by full name (uses CONCAT_WS / CONCAT)
        $this->getJson('/api/activity-logs?search='.urlencode('Charlie Staff'))
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.user_id', $staff->id);

        // Search for "Deleted User" matches null user_id rows for admin
        $this->getJson('/api/activity-logs?search='.urlencode('Deleted User'))
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.user_id', null);
    }

    public function test_admin_export_csv_validates_sanitizes_formula_injection_and_logs_audit_event(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test', 'Admin');
        Sanctum::actingAs($admin);

        // Validation error: end_date before start_date
        $this->postJson('/api/activity-logs/export-csv', [
            'start_date' => '2026-06-10',
            'end_date' => '2026-06-01',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['end_date']);

        // Empty range -> 422
        $this->postJson('/api/activity-logs/export-csv', [
            'start_date' => '2026-01-01',
            'end_date' => '2026-01-31',
        ])->assertStatus(422);

        // Seed a log containing CSV formula payload
        $this->createLog(
            $admin,
            'update',
            '=CMD("calc") suspicious formula',
            Carbon::parse('2026-06-05 10:00:00')
        );

        $response = $this->post('/api/activity-logs/export-csv', [
            'start_date' => '2026-06-01',
            'end_date' => '2026-06-10',
        ], ['Accept' => 'application/json']);

        $response->assertStatus(200);
        $this->assertStringContainsString('text/csv', (string) $response->headers->get('Content-Type'));

        $csv = $response->streamedContent();
        // UTF-8 BOM + Header + sanitized formula cell prefixed with single quote
        $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
        $this->assertStringContainsString('Name,Email,Action,Description', $csv);
        $this->assertStringContainsString("'=CMD(\"\"calc\"\") suspicious formula", $csv);

        // Audit log was created for the export itself
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'export_csv',
        ]);
    }

    public function test_admin_bulk_delete_removes_logs_in_date_range_and_preserves_others(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test', 'Admin');
        Sanctum::actingAs($admin);

        $inRange1 = $this->createLog($admin, 'login', 'Inside 1', Carbon::parse('2026-03-05 09:00:00'));
        $inRange2 = $this->createLog($admin, 'logout', 'Inside 2', Carbon::parse('2026-03-10 15:00:00'));
        $outside = $this->createLog($admin, 'create', 'Outside', Carbon::parse('2026-04-01 09:00:00'));

        // Empty range -> 422
        $this->postJson('/api/activity-logs/bulk-delete', [
            'start_date' => '2025-01-01',
            'end_date' => '2025-01-31',
        ])->assertStatus(422);

        // Delete March 2026 logs
        $this->postJson('/api/activity-logs/bulk-delete', [
            'start_date' => '2026-03-01',
            'end_date' => '2026-03-31',
        ])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully deleted 2 activity log(s) from 2026-03-01 to 2026-03-31.');

        $this->assertSoftDeleted('activity_logs', ['id' => $inRange1->id]);
        $this->assertSoftDeleted('activity_logs', ['id' => $inRange2->id]);
        $this->assertNotSoftDeleted('activity_logs', ['id' => $outside->id]);

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'bulk_delete',
        ]);
    }

    public function test_admin_prune_soft_deletes_only_logs_older_than_retention_period(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test', 'Admin');
        Sanctum::actingAs($admin);

        $recent = $this->createLog($admin, 'login', 'Recent login', now()->subDays(5));

        // Nothing to prune yet
        $this->postJson('/api/activity-logs/prune')
            ->assertStatus(200)
            ->assertJsonPath('pruned_count', 0);

        $old1 = $this->createLog($admin, 'login', 'Old 31 days', now()->subDays(31));
        $old2 = $this->createLog($admin, 'logout', 'Old 60 days', now()->subDays(60));

        $this->postJson('/api/activity-logs/prune')
            ->assertStatus(200)
            ->assertJsonPath('pruned_count', 2);

        $this->assertSoftDeleted('activity_logs', ['id' => $old1->id]);
        $this->assertSoftDeleted('activity_logs', ['id' => $old2->id]);
        $this->assertNotSoftDeleted('activity_logs', ['id' => $recent->id]);

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'bulk_delete',
            'description' => 'Pruned 2 activity log(s) older than 30 days',
        ]);
    }
}
