<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\Section;
use App\Models\Strand;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StrandApiTest extends TestCase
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

    private function createStudentForStrand(Strand $strand, ?Section $section, array $overrides = []): Student
    {
        $suffix = (string) rand(100000, 999999);

        $student = Student::create([
            'student_number' => $overrides['student_number'] ?? '26-'.$suffix,
            'lrn' => $overrides['lrn'] ?? '109200'.$suffix,
            'first_name' => $overrides['first_name'] ?? 'Juan',
            'last_name' => $overrides['last_name'] ?? 'Dela Cruz',
            'middle_name' => $overrides['middle_name'] ?? 'S.',
            'email' => $overrides['email'] ?? "student{$suffix}@example.test",
            'contact_number' => '09171234567',
            'status' => $overrides['status'] ?? 'enrolled',
        ]);

        $student->profile()->create([
            'date_of_birth' => '2009-05-10',
            'gender' => $overrides['gender'] ?? 'Male',
            'place_of_birth' => 'Manila',
            'citizenship' => 'Filipino',
            'civil_status' => 'Single',
            'religion' => 'Catholic',
            'home_address' => 'San Jose',
        ]);

        $student->academic()->create([
            'current_school_attended' => 'San Jose National High School',
            'strand_id' => $strand->id,
            'section_id' => $section?->id,
            'grade_level' => '11',
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
            'general_average' => 91.50,
        ]);

        $student->family()->create([
            'guardian_name' => 'Maria Dela Cruz',
            'guardian_occupation' => 'Teacher',
            'guardian_contact' => '09179998888',
        ]);

        return $student;
    }

    public function test_strand_endpoints_enforce_authentication_and_head_staff_rbac(): void
    {
        $strand = Strand::create(['code' => 'STEM', 'description' => 'Science & Math']);

        // Unauthenticated -> 401
        $this->getJson('/api/strands')->assertStatus(401);
        $this->postJson('/api/strands', [])->assertStatus(401);
        $this->putJson("/api/strands/{$strand->id}", [])->assertStatus(401);
        $this->deleteJson("/api/strands/{$strand->id}")->assertStatus(401);
        $this->postJson('/api/strands/bulk-delete', ['ids' => [$strand->id]])->assertStatus(401);
        $this->getJson("/api/strands/export-csv?strand_id={$strand->id}")->assertStatus(401);
        $this->getJson("/api/strands/export-pdf?strand_id={$strand->id}")->assertStatus(401);

        // Admin is blocked (Head & Staff only) -> 403
        Sanctum::actingAs($this->createUser('admin', 'admin@example.test'));
        $this->getJson('/api/strands')->assertStatus(403);
        $this->postJson('/api/strands', ['code' => 'ABM', 'description' => 'Business'])->assertStatus(403);
        $this->putJson("/api/strands/{$strand->id}", ['code' => 'STEM', 'description' => 'Updated'])->assertStatus(403);
        $this->deleteJson("/api/strands/{$strand->id}")->assertStatus(403);
        $this->postJson('/api/strands/bulk-delete', ['ids' => [$strand->id]])->assertStatus(403);
        $this->getJson("/api/strands/export-csv?strand_id={$strand->id}")->assertStatus(403);
        $this->getJson("/api/strands/export-pdf?strand_id={$strand->id}")->assertStatus(403);
    }

    public function test_index_lists_strands_with_enrolled_only_counts_and_search(): void
    {
        $stem = Strand::create(['code' => 'STEM', 'description' => 'Science, Tech, Engineering, Math']);
        $abm = Strand::create(['code' => 'ABM', 'description' => 'Accountancy and Business Management']);
        $section = Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $stem->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);

        // Only enrolled non-deleted students should be counted
        $this->createStudentForStrand($stem, $section, ['status' => 'enrolled']);
        $this->createStudentForStrand($stem, $section, ['status' => 'pending']);
        $trashed = $this->createStudentForStrand($stem, $section, ['status' => 'enrolled']);
        $trashed->delete();

        Sanctum::actingAs($this->createUser('staff', 'staff@example.test'));

        $this->getJson('/api/strands')
            ->assertStatus(200)
            ->assertJsonPath('total', 2);

        $this->getJson('/api/strands?search=Science')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $stem->id)
            ->assertJsonPath('data.0.students_count', 1);

        $this->getJson('/api/strands?search=ABM')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $abm->id)
            ->assertJsonPath('data.0.students_count', 0);
    }

    public function test_head_or_staff_can_create_update_delete_and_bulk_delete_strands(): void
    {
        $head = $this->createUser('head', 'head@example.test');
        Sanctum::actingAs($head);

        Cache::put('public_strands', ['stale'], 60);

        // Store validation
        $this->postJson('/api/strands', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['code', 'description']);

        // Store valid strand
        $createRes = $this->postJson('/api/strands', [
            'code' => 'HUMSS',
            'description' => 'Humanities and Social Sciences',
        ])
            ->assertStatus(201)
            ->assertJsonPath('strand.code', 'HUMSS');

        $this->assertFalse(Cache::has('public_strands'));
        $strandId = $createRes->json('strand.id');

        // Duplicate code rejected
        $this->postJson('/api/strands', [
            'code' => 'HUMSS',
            'description' => 'Duplicate',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['code']);

        // Update missing -> 404
        $this->putJson('/api/strands/00000000-0000-0000-0000-000000000000', [
            'code' => 'MISSING',
            'description' => 'Missing',
        ])->assertStatus(404);

        // Update existing
        $this->putJson("/api/strands/{$strandId}", [
            'code' => 'HUMSS-A',
            'description' => 'Updated Humanities',
        ])
            ->assertStatus(200)
            ->assertJsonPath('strand.code', 'HUMSS-A');

        // Delete missing -> 404
        $this->deleteJson('/api/strands/00000000-0000-0000-0000-000000000000')
            ->assertStatus(404);

        // Single delete
        $this->deleteJson("/api/strands/{$strandId}")
            ->assertStatus(200);
        $this->assertSoftDeleted('strands', ['id' => $strandId]);

        // Bulk delete
        $s1 = Strand::create(['code' => 'GAS', 'description' => 'General Academic']);
        $s2 = Strand::create(['code' => 'ICT', 'description' => 'Information and Communications Tech']);

        $this->postJson('/api/strands/bulk-delete', ['ids' => [$s1->id, $s2->id]])
            ->assertStatus(200);

        $this->assertSoftDeleted('strands', ['id' => $s1->id]);
        $this->assertSoftDeleted('strands', ['id' => $s2->id]);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $head->id,
            'action' => 'bulk_delete',
            'description' => 'Bulk deleted 2 strand(s)',
        ]);
    }

    public function test_export_csv_handles_empty_strand_sanitizes_cells_and_logs_activity(): void
    {
        $staff = $this->createUser('staff', 'staff@example.test');
        Sanctum::actingAs($staff);

        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM Track']);
        $section = Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);

        // No enrolled students yet -> 422
        $this->getJson("/api/strands/export-csv?strand_id={$strand->id}")
            ->assertStatus(422)
            ->assertJsonPath('message', 'No enrolled students found for this strand.');

        $this->createStudentForStrand($strand, $section, [
            'first_name' => '=SUM(A1:A2)',
            'last_name' => 'Reyes',
            'gender' => 'Male',
            'status' => 'enrolled',
        ]);
        $this->createStudentForStrand($strand, $section, [
            'first_name' => 'Maria',
            'last_name' => 'Santos',
            'gender' => 'Female',
            'status' => 'enrolled',
        ]);

        $response = $this->get("/api/strands/export-csv?strand_id={$strand->id}");
        $response->assertStatus(200);
        $this->assertStringContainsString('text/csv', (string) $response->headers->get('Content-Type'));

        $csv = $response->streamedContent();
        $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
        $this->assertStringContainsString('SECTION: STEM-11A', $csv);
        $this->assertStringContainsString("'=SUM(A1:A2)", $csv);
        $this->assertStringContainsString('MALE', $csv);
        $this->assertStringContainsString('FEMALE', $csv);

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $staff->id,
            'action' => 'export_csv',
            'description' => 'Exported CSV masterlist for strand: STEM',
        ]);
    }

    public function test_export_pdf_preview_and_signed_masterlist_download(): void
    {
        $head = $this->createUser('head', 'head@example.test');
        Sanctum::actingAs($head);

        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM Track']);
        $section = Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);

        $this->createStudentForStrand($strand, $section, ['status' => 'enrolled', 'gender' => 'Male']);
        $this->createStudentForStrand($strand, $section, ['status' => 'pending', 'gender' => 'Female']);

        // Preview mode (log omitted/false) returns only enrolled students
        $this->getJson("/api/strands/export-pdf?strand_id={$strand->id}")
            ->assertStatus(200)
            ->assertJsonPath('strand_code', 'STEM')
            ->assertJsonCount(1, 'students');

        // Signed download URL generation (log=true)
        $signedRes = $this->getJson("/api/strands/export-pdf?strand_id={$strand->id}&log=true")
            ->assertStatus(200)
            ->assertJsonStructure(['message', 'url']);

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $head->id,
            'action' => 'export_pdf',
            'description' => 'Exported PDF masterlist for strand: STEM',
        ]);

        // Unsigned download attempt is rejected by signed middleware (403)
        $this->get("/api/download/strand-masterlist/{$strand->id}")
            ->assertStatus(403);

        // Valid signed URL downloads actual PDF
        $downloadRes = $this->get($signedRes->json('url'));
        $downloadRes->assertStatus(200);
        $this->assertStringContainsString('application/pdf', (string) $downloadRes->headers->get('Content-Type'));
        $this->assertStringStartsWith('%PDF-', $downloadRes->getContent());
    }
}
