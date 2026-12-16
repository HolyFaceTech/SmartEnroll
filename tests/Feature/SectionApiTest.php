<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\EnrollmentSetting;
use App\Models\Section;
use App\Models\Strand;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SectionApiTest extends TestCase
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

    private function createStudentInSection(Strand $strand, Section $section, array $overrides = []): Student
    {
        $suffix = (string) rand(100000, 999999);

        $student = Student::create([
            'student_number' => $overrides['student_number'] ?? '26-'.$suffix,
            'lrn' => $overrides['lrn'] ?? '109300'.$suffix,
            'first_name' => $overrides['first_name'] ?? 'Juan',
            'last_name' => $overrides['last_name'] ?? 'Dela Cruz',
            'middle_name' => $overrides['middle_name'] ?? 'S.',
            'email' => $overrides['email'] ?? "secstudent{$suffix}@example.test",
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
            'section_id' => $section->id,
            'grade_level' => $section->grade_level,
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
            'general_average' => 92.00,
        ]);

        $student->family()->create([
            'guardian_name' => 'Elena Dela Cruz',
            'guardian_occupation' => 'Nurse',
            'guardian_contact' => '09178889999',
        ]);

        return $student;
    }

    public function test_section_endpoints_enforce_authentication_and_head_staff_rbac(): void
    {
        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $section = Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);

        // Unauthenticated -> 401
        $this->getJson('/api/sections')->assertStatus(401);
        $this->postJson('/api/sections', [])->assertStatus(401);
        $this->putJson("/api/sections/{$section->id}", [])->assertStatus(401);
        $this->deleteJson("/api/sections/{$section->id}")->assertStatus(401);
        $this->postJson('/api/sections/bulk-delete', ['ids' => [$section->id]])->assertStatus(401);
        $this->getJson("/api/sections/export-csv?section_id={$section->id}")->assertStatus(401);
        $this->getJson("/api/sections/export-pdf?section_id={$section->id}")->assertStatus(401);

        // Admin blocked -> 403
        Sanctum::actingAs($this->createUser('admin', 'admin@example.test'));
        $this->getJson('/api/sections')->assertStatus(403);
        $this->postJson('/api/sections', [
            'name' => 'STEM-11B',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 35,
        ])->assertStatus(403);
        $this->putJson("/api/sections/{$section->id}", [
            'name' => 'STEM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 45,
        ])->assertStatus(403);
        $this->deleteJson("/api/sections/{$section->id}")->assertStatus(403);
        $this->postJson('/api/sections/bulk-delete', ['ids' => [$section->id]])->assertStatus(403);
        $this->getJson("/api/sections/export-csv?section_id={$section->id}")->assertStatus(403);
        $this->getJson("/api/sections/export-pdf?section_id={$section->id}")->assertStatus(403);
    }

    public function test_index_lists_sections_with_enrolled_count_and_search(): void
    {
        $stem = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $secA = Section::create([
            'name' => 'EINSTEIN',
            'strand_id' => $stem->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);
        Section::create([
            'name' => 'NEWTON',
            'strand_id' => $stem->id,
            'grade_level' => '12',
            'capacity' => 35,
        ]);

        // Only active enrolled students should increment enrolled_count
        $this->createStudentInSection($stem, $secA, ['status' => 'enrolled']);
        $this->createStudentInSection($stem, $secA, ['status' => 'pending']);
        $trashed = $this->createStudentInSection($stem, $secA, ['status' => 'enrolled']);
        $trashed->delete();

        Sanctum::actingAs($this->createUser('staff', 'staff@example.test'));

        $this->getJson('/api/sections')
            ->assertStatus(200)
            ->assertJsonPath('total', 2);

        $this->getJson('/api/sections?search=EINSTEIN')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $secA->id)
            ->assertJsonPath('data.0.strand.code', 'STEM')
            ->assertJsonPath('data.0.enrolled_count', 1);
    }

    public function test_head_or_staff_can_create_update_delete_and_bulk_delete_sections(): void
    {
        $head = $this->createUser('head', 'head@example.test');
        $strand = Strand::create(['code' => 'ABM', 'description' => 'ABM']);

        Sanctum::actingAs($head);

        // Validation errors
        $this->postJson('/api/sections', [
            'name' => '',
            'strand_id' => 'bad-id',
            'grade_level' => '9',
            'capacity' => 0,
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'strand_id', 'grade_level', 'capacity']);

        // Valid create
        $createRes = $this->postJson('/api/sections', [
            'name' => 'ABM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ])
            ->assertStatus(201)
            ->assertJsonPath('section.name', 'ABM-11A');

        $sectionId = $createRes->json('section.id');

        // Duplicate name rejected
        $this->postJson('/api/sections', [
            'name' => 'ABM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name']);

        // Update existing
        $this->putJson("/api/sections/{$sectionId}", [
            'name' => 'ABM-11A-HONORS',
            'strand_id' => $strand->id,
            'grade_level' => '12',
            'capacity' => 30,
        ])
            ->assertStatus(200)
            ->assertJsonPath('section.name', 'ABM-11A-HONORS')
            ->assertJsonPath('section.capacity', 30);

        // Single delete
        $this->deleteJson("/api/sections/{$sectionId}")
            ->assertStatus(200);
        $this->assertSoftDeleted('sections', ['id' => $sectionId]);

        // Bulk delete
        $s1 = Section::create(['name' => 'ABM-12A', 'strand_id' => $strand->id, 'grade_level' => '12', 'capacity' => 40]);
        $s2 = Section::create(['name' => 'ABM-12B', 'strand_id' => $strand->id, 'grade_level' => '12', 'capacity' => 40]);

        $this->postJson('/api/sections/bulk-delete', ['ids' => [$s1->id, $s2->id]])
            ->assertStatus(200);

        $this->assertSoftDeleted('sections', ['id' => $s1->id]);
        $this->assertSoftDeleted('sections', ['id' => $s2->id]);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $head->id,
            'action' => 'bulk_delete',
            'description' => 'Bulk deleted 2 section(s)',
        ]);
        $this->putJson('/api/sections/00000000-0000-0000-0000-000000000000', [
            'name' => 'MISSING',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 30,
        ])->assertStatus(404);
        $this->deleteJson('/api/sections/00000000-0000-0000-0000-000000000000')->assertStatus(404);
        $this->getJson("/api/sections/{$sectionId}")->assertStatus(405);
    }

    public function test_export_csv_handles_empty_section_sanitizes_cells_and_logs_activity(): void
    {
        $staff = $this->createUser('staff', 'staff@example.test');
        Sanctum::actingAs($staff);

        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $section = Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);

        // Empty section -> 422
        $this->getJson("/api/sections/export-csv?section_id={$section->id}")
            ->assertStatus(422)
            ->assertJsonPath('message', 'No enrolled students found in this section.');

        $this->createStudentInSection($strand, $section, [
            'first_name' => '@cmd',
            'last_name' => 'Alvarez',
            'gender' => 'Male',
            'status' => 'enrolled',
        ]);
        $this->createStudentInSection($strand, $section, [
            'first_name' => 'Clara',
            'last_name' => 'Bautista',
            'gender' => 'Female',
            'status' => 'enrolled',
        ]);

        $response = $this->get("/api/sections/export-csv?section_id={$section->id}");
        $response->assertStatus(200);
        $this->assertStringContainsString('text/csv', (string) $response->headers->get('Content-Type'));

        $csv = $response->streamedContent();
        $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
        $this->assertStringContainsString('SECTION: STEM-11A', $csv);
        $this->assertStringContainsString('STRAND: STEM', $csv);
        $this->assertStringContainsString("'@cmd", $csv);
        $this->assertStringContainsString('MALE', $csv);
        $this->assertStringContainsString('FEMALE', $csv);

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $staff->id,
            'action' => 'export_csv',
            'description' => 'Exported CSV masterlist for section: STEM-11A',
        ]);
    }

    public function test_export_pdf_preview_and_signed_masterlist_download(): void
    {
        $head = $this->createUser('head', 'head@example.test');
        Sanctum::actingAs($head);

        EnrollmentSetting::create([
            'start_date' => '2026-06-01',
            'end_date' => '2026-07-01',
            'school_year' => '2026-2027',
            'term' => '1st',
        ]);

        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $section = Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);

        $this->createStudentInSection($strand, $section, ['status' => 'enrolled', 'gender' => 'Male']);
        $this->createStudentInSection($strand, $section, ['status' => 'pending', 'gender' => 'Female']);

        // Preview JSON returns only enrolled students
        $this->getJson("/api/sections/export-pdf?section_id={$section->id}")
            ->assertStatus(200)
            ->assertJsonPath('section_name', 'STEM-11A')
            ->assertJsonPath('grade_level', '11')
            ->assertJsonCount(1, 'students');

        // Signed URL generation (log=true)
        $signedRes = $this->getJson("/api/sections/export-pdf?section_id={$section->id}&log=true")
            ->assertStatus(200)
            ->assertJsonStructure(['message', 'url']);

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $head->id,
            'action' => 'export_pdf',
            'description' => 'Exported PDF masterlist for section: STEM-11A',
        ]);

        // Unsigned request rejected (403)
        $this->get("/api/download/section-masterlist/{$section->id}")
            ->assertStatus(403);

        // Valid signed URL downloads actual PDF
        $downloadRes = $this->get($signedRes->json('url'));
        $downloadRes->assertStatus(200);
        $this->assertStringContainsString('application/pdf', (string) $downloadRes->headers->get('Content-Type'));
        $this->assertStringStartsWith('%PDF-', $downloadRes->getContent());
    }
}
