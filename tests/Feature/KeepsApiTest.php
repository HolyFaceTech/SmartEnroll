<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class KeepsApiTest extends TestCase
{
    use RefreshDatabase;

    private array $cleanupDirs = [];

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        CheckMaintenanceMode::syncCache(false);
    }

    protected function tearDown(): void
    {
        foreach ($this->cleanupDirs as $dir) {
            if (File::isDirectory($dir)) {
                File::deleteDirectory($dir);
            }
        }

        parent::tearDown();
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

    private function createStudentWithPhysicalFiles(string $lrn = '999800000001'): Student
    {
        $student = Student::create([
            'student_number' => '26-88001',
            'lrn' => $lrn,
            'first_name' => 'Juan',
            'last_name' => 'Dela Cruz',
            'email' => "keeps{$lrn}@example.test",
            'contact_number' => '09171234567',
            'status' => 'enrolled',
        ]);

        $dir = storage_path("app/private/students/{$lrn}");
        File::makeDirectory($dir, 0755, true, true);
        $this->cleanupDirs[] = $dir;

        $psaFile = "students/{$lrn}/1700000001_psa_birth.pdf";
        $gmFile = "students/{$lrn}/1700000002_good_moral.pdf";
        $photoFile = "students/{$lrn}/1700000003_id_photo.png";

        File::put(storage_path("app/private/{$psaFile}"), '%PDF-1.4 PSA CONTENT');
        File::put(storage_path("app/private/{$gmFile}"), '%PDF-1.4 GOOD MORAL CONTENT');
        File::put(storage_path("app/private/{$photoFile}"), 'PNG-DATA');

        $student->requirement()->create([
            'hard_copies' => [],
            'psa' => $psaFile,
            'good_moral' => $gmFile,
            'photo_2x2' => $photoFile,
        ]);

        return $student;
    }

    public function test_keeps_requires_authentication_and_allows_all_portal_roles(): void
    {
        $student = $this->createStudentWithPhysicalFiles('999800000010');

        // Unauthenticated -> 401
        $this->getJson('/api/keeps')->assertStatus(401);
        $this->getJson("/api/keeps/{$student->id}")->assertStatus(401);
        $this->postJson("/api/keeps/{$student->id}/download-zip", ['files' => ['psa']])->assertStatus(401);
        $this->postJson("/api/keeps/{$student->id}/delete-files", ['files' => ['psa']])->assertStatus(401);

        // Admin, Head, and Staff all have access
        foreach (['admin', 'head', 'staff'] as $role) {
            Sanctum::actingAs($this->createUser($role, "{$role}@example.test"));
            $this->getJson('/api/keeps')->assertStatus(200);
            $this->getJson("/api/keeps/{$student->id}")->assertStatus(200);
        }
    }

    public function test_index_and_show_support_search_and_404_handling(): void
    {
        $student = $this->createStudentWithPhysicalFiles('999800000020');

        Sanctum::actingAs($this->createUser('admin', 'admin@example.test'));

        // Folder search by "Last, First"
        $this->getJson('/api/keeps?search='.urlencode('Dela Cruz, Juan'))
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $student->id);

        // Missing folder -> 404
        $this->getJson('/api/keeps/00000000-0000-0000-0000-000000000000')
            ->assertStatus(404);

        // All 3 physical files listed
        $this->getJson("/api/keeps/{$student->id}")
            ->assertStatus(200)
            ->assertJsonCount(3, 'files');

        // Filtered by category/filename search
        $this->getJson("/api/keeps/{$student->id}?search=moral")
            ->assertStatus(200)
            ->assertJsonCount(1, 'files')
            ->assertJsonPath('files.0.id', 'good_moral');
    }

    public function test_download_zip_validates_handles_missing_files_and_streams_zip_archive(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test');
        $student = $this->createStudentWithPhysicalFiles('999800000030');

        Sanctum::actingAs($admin);

        // Validation error
        $this->postJson("/api/keeps/{$student->id}/download-zip", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['files']);

        // No matching files -> 404
        $this->postJson("/api/keeps/{$student->id}/download-zip", ['files' => ['diploma']])
            ->assertStatus(404);

        // Valid ZIP download
        $response = $this->post("/api/keeps/{$student->id}/download-zip", [
            'files' => ['psa', 'good_moral'],
        ], ['Accept' => 'application/json']);

        $response->assertStatus(200);

        // Capture BinaryFileResponse bytes (also triggers deleteFileAfterSend cleanup)
        ob_start();
        $response->baseResponse->sendContent();
        $zipBytes = ob_get_clean();

        $this->assertStringStartsWith('PK', $zipBytes);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'export_zip',
        ]);
    }

    public function test_delete_files_removes_physical_files_clears_db_columns_and_logs_single_and_bulk(): void
    {
        $staff = $this->createUser('staff', 'staff@example.test');
        $student = $this->createStudentWithPhysicalFiles('999800000040');

        Sanctum::actingAs($staff);

        $psaPath = storage_path('app/private/'.$student->requirement->psa);
        $gmPath = storage_path('app/private/'.$student->requirement->good_moral);
        $photoPath = storage_path('app/private/'.$student->requirement->photo_2x2);

        $this->assertFileExists($psaPath);

        // Single delete
        $this->postJson("/api/keeps/{$student->id}/delete-files", ['files' => ['psa']])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully deleted 1 file(s).');

        $this->assertFileDoesNotExist($psaPath);
        $this->assertNull($student->requirement->fresh()->psa);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $staff->id,
            'action' => 'delete',
        ]);

        // Deleting already-removed column -> 404
        $this->postJson("/api/keeps/{$student->id}/delete-files", ['files' => ['psa']])
            ->assertStatus(404);

        // Bulk delete remaining 2 files
        $this->postJson("/api/keeps/{$student->id}/delete-files", ['files' => ['good_moral', 'photo_2x2']])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully deleted 2 file(s).');

        $this->assertFileDoesNotExist($gmPath);
        $this->assertFileDoesNotExist($photoPath);
        $this->assertNull($student->requirement->fresh()->good_moral);
        $this->assertNull($student->requirement->fresh()->photo_2x2);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $staff->id,
            'action' => 'bulk_delete',
        ]);
    }

    public function test_stream_file_requires_valid_signature_and_serves_private_file(): void
    {
        $student = $this->createStudentWithPhysicalFiles('999800000099');

        // Unsigned request is rejected (403)
        $this->get("/api/files/student/{$student->id}/psa")
            ->assertStatus(403);

        // Signed URL returned by Keeps::show streams the private file cleanly
        Sanctum::actingAs($this->createUser('staff', 'stream.staff@example.test'));
        $showRes = $this->getJson("/api/keeps/{$student->id}")->assertOk();
        $psaUrl = collect($showRes->json('files'))->firstWhere('id', 'psa')['path'] ?? null;

        $this->assertNotNull($psaUrl);
        $this->get($psaUrl)
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff');
    }
}
