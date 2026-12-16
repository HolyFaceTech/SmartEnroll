<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\Backup;
use App\Models\User;
use App\Services\Backup\DatabaseDumper;
use App\Services\Backup\FileArchiver;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;
use ZipArchive;

class BackupApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        Storage::fake('local');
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

    private function mockBackupDependencies(): void
    {
        $this->mock(DatabaseDumper::class, function ($mock) {
            $mock->shouldReceive('dumpToFile')
                ->andReturnUsing(function (string $path): array {
                    file_put_contents($path, "-- Mock SQL Dump\nSELECT 1;\n");

                    return [
                        'database_name' => 'smartenroll_test',
                        'table_count' => 10,
                        'total_rows' => 25,
                        'tables' => [
                            'students' => ['rows' => 25, 'schema_only' => false],
                        ],
                        'sql_sha256' => hash_file('sha256', $path),
                    ];
                });
        });

        $this->mock(FileArchiver::class, function ($mock) {
            $mock->shouldReceive('addPublicFilesToZip')
                ->andReturnUsing(function (ZipArchive $zip): array {
                    $zip->addFromString('files/public/students/sample/doc.txt', 'sample-document-content');

                    return [
                        'file_count' => 1,
                        'source_bytes' => 23,
                    ];
                });
        });
    }

    private function createStoredBackup(User $admin, string $type, string $filename, ?Carbon $createdAt = null, bool $createFile = true): Backup
    {
        $path = 'backups/'.$filename;
        $content = "PK\x03\x04MOCK-ZIP-{$filename}";

        if ($createFile) {
            Storage::disk('local')->put($path, $content);
        }

        $backup = Backup::create([
            'filename' => $filename,
            'type' => $type,
            'disk' => 'local',
            'path' => $path,
            'size_bytes' => strlen($content),
            'checksum_sha256' => hash('sha256', $content),
            'notes' => "Note for {$filename}",
            'manifest' => ['type' => $type],
            'user_id' => $admin->id,
        ]);

        if ($createdAt) {
            $backup->timestamps = false;
            $backup->forceFill([
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ])->saveQuietly();
        }

        return $backup;
    }

    public function test_backup_endpoints_enforce_authentication_and_admin_only_rbac(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        $backup = $this->createStoredBackup($admin, 'full', 'sample_full.zip');

        // Unauthenticated -> 401
        $this->getJson('/api/backups')->assertStatus(401);
        $this->postJson('/api/backups', ['type' => 'full', 'notes' => 'Test'])->assertStatus(401);
        $this->getJson("/api/backups/{$backup->id}")->assertStatus(401);
        $this->postJson("/api/backups/{$backup->id}/download-url")->assertStatus(401);
        $this->deleteJson("/api/backups/{$backup->id}")->assertStatus(401);
        $this->postJson('/api/backups/bulk-delete', ['ids' => [$backup->id]])->assertStatus(401);
        $this->postJson('/api/backups/prune', ['keep_latest' => 5])->assertStatus(401);

        // Head & Staff -> 403
        foreach (['head', 'staff'] as $role) {
            Sanctum::actingAs($this->createUser($role, "{$role}@example.test"));

            $this->getJson('/api/backups')->assertStatus(403);
            $this->postJson('/api/backups', ['type' => 'full', 'notes' => 'Test'])->assertStatus(403);
            $this->getJson("/api/backups/{$backup->id}")->assertStatus(403);
            $this->postJson("/api/backups/{$backup->id}/download-url")->assertStatus(403);
            $this->deleteJson("/api/backups/{$backup->id}")->assertStatus(403);
            $this->postJson('/api/backups/bulk-delete', ['ids' => [$backup->id]])->assertStatus(403);
            $this->postJson('/api/backups/prune', ['keep_latest' => 5])->assertStatus(403);
        }
    }

    public function test_admin_index_and_show_return_filtered_backups_and_summary(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        $full = $this->createStoredBackup($admin, 'full', 'smartenroll_full_1.zip', now()->subHours(2));
        $this->createStoredBackup($admin, 'database', 'smartenroll_database_1.zip', now()->subHour());
        $this->createStoredBackup($admin, 'files', 'smartenroll_files_1.zip', now());

        Sanctum::actingAs($admin);

        // Full listing + summary counts
        $this->getJson('/api/backups')
            ->assertStatus(200)
            ->assertJsonPath('total', 3)
            ->assertJsonPath('summary.total_backups', 3)
            ->assertJsonPath('summary.full_count', 1)
            ->assertJsonPath('summary.database_count', 1)
            ->assertJsonPath('summary.files_count', 1);

        // Filter by type
        $this->getJson('/api/backups?type=database')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.type', 'database');

        // Search by filename
        $this->getJson('/api/backups?search=full_1')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $full->id);

        // Show single backup + missing 404
        $this->getJson("/api/backups/{$full->id}")
            ->assertStatus(200)
            ->assertJsonPath('id', $full->id)
            ->assertJsonPath('file_exists', true);

        $this->getJson('/api/backups/999999')->assertStatus(404);
    }

    public function test_admin_store_creates_verified_zip_archive_and_respects_validation_and_lock(): void
    {
        $this->mockBackupDependencies();

        $admin = $this->createUser('admin', 'admin@example.test');
        Sanctum::actingAs($admin);

        // Validation errors
        $this->postJson('/api/backups', ['type' => 'invalid', 'notes' => ''])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['type', 'notes']);

        // Create a FULL backup (SQL dump + public files + manifest.json)
        $res = $this->postJson('/api/backups', [
            'type' => 'full',
            'notes' => 'Pre-deployment full snapshot',
        ])
            ->assertStatus(201)
            ->assertJsonPath('message', 'System backup successfully created!')
            ->assertJsonPath('backup.type', 'full')
            ->assertJsonPath('backup.notes', 'Pre-deployment full snapshot');

        $backup = Backup::findOrFail($res->json('backup.id'));
        Storage::disk('local')->assertExists($backup->path);

        $fullZipPath = Storage::disk('local')->path($backup->path);
        $this->assertSame(hash_file('sha256', $fullZipPath), $backup->checksum_sha256);

        // Inspect actual ZIP contents
        $zip = new ZipArchive;
        $this->assertTrue($zip->open($fullZipPath) === true);
        $this->assertNotFalse($zip->locateName('manifest.json'));
        $this->assertNotFalse($zip->locateName('database/database.sql'));
        $this->assertNotFalse($zip->locateName('files/public/students/sample/doc.txt'));
        $zip->close();

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'create',
        ]);

        // Active backup lock returns 409 Conflict
        $lock = Cache::lock('smartenroll_backup_lock', 300);
        $this->assertTrue($lock->get());
        try {
            $this->postJson('/api/backups', [
                'type' => 'files',
                'notes' => 'Should be blocked by lock',
            ])->assertStatus(409);
        } finally {
            $lock->release();
        }
    }

    public function test_admin_generate_download_url_and_signed_download(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        $validBackup = $this->createStoredBackup($admin, 'database', 'valid_backup.zip', now(), true);
        $missingFileBackup = $this->createStoredBackup($admin, 'database', 'missing_file.zip', now(), false);

        Sanctum::actingAs($admin);

        // Non-existent ID -> 404
        $this->postJson('/api/backups/999999/download-url')->assertStatus(404);

        // Missing physical file -> 404
        $this->postJson("/api/backups/{$missingFileBackup->id}/download-url")->assertStatus(404);

        // Valid backup generates temporary signed URL and logs download
        $res = $this->postJson("/api/backups/{$validBackup->id}/download-url")
            ->assertStatus(200)
            ->assertJsonPath('filename', 'valid_backup.zip')
            ->assertJsonStructure(['url', 'filename']);

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'download',
            'description' => 'Downloaded system backup: valid_backup.zip',
        ]);

        // Unsigned download rejected by signed middleware (403)
        $this->get("/api/download/backup/{$validBackup->id}")->assertStatus(403);

        // Valid signed URL streams ZIP bytes
        $downloadRes = $this->get($res->json('url'));
        $downloadRes->assertStatus(200);
        $this->assertStringContainsString('application/zip', (string) $downloadRes->headers->get('Content-Type'));
        $this->assertStringStartsWith('PK', $downloadRes->streamedContent());
    }

    public function test_admin_destroy_bulk_delete_and_prune_remove_both_records_and_files(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        Sanctum::actingAs($admin);

        $b1 = $this->createStoredBackup($admin, 'full', 'b1.zip', now()->subDays(5));
        $b2 = $this->createStoredBackup($admin, 'database', 'b2.zip', now()->subDays(4));
        $b3 = $this->createStoredBackup($admin, 'files', 'b3.zip', now()->subDays(3));
        $b4 = $this->createStoredBackup($admin, 'full', 'b4.zip', now()->subDays(2));
        $b5 = $this->createStoredBackup($admin, 'full', 'b5.zip', now()->subDay());

        // Delete missing -> 404
        $this->deleteJson('/api/backups/999999')->assertStatus(404);

        // Single delete removes DB row + file on disk
        $this->deleteJson("/api/backups/{$b1->id}")
            ->assertStatus(200);
        $this->assertDatabaseMissing('backups', ['id' => $b1->id]);
        Storage::disk('local')->assertMissing($b1->path);

        // Bulk delete b2 & b3
        $this->postJson('/api/backups/bulk-delete', ['ids' => [$b2->id, $b3->id]])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully deleted 2 selected backup(s).');
        Storage::disk('local')->assertMissing($b2->path);
        Storage::disk('local')->assertMissing($b3->path);

        // Prune: keep_latest=1 removes b4 and preserves newest b5
        $this->postJson('/api/backups/prune', ['keep_latest' => 1])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully pruned 1 older backup(s).');

        $this->assertDatabaseMissing('backups', ['id' => $b4->id]);
        Storage::disk('local')->assertMissing($b4->path);
        $this->assertDatabaseHas('backups', ['id' => $b5->id]);
        Storage::disk('local')->assertExists($b5->path);

        // Second prune with keep_latest=1 is a clean no-op
        $this->postJson('/api/backups/prune', ['keep_latest' => 1])
            ->assertStatus(200)
            ->assertJsonPath('message', 'No older backups to prune (currently within the latest 1).');
    }
}
