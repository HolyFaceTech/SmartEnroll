<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\Section;
use App\Models\Strand;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\URL;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CorApiTest extends TestCase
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

    private function createEnrolledStudent(Strand $strand, Section $section): Student
    {
        $student = Student::create([
            'student_number' => '26-00042',
            'lrn' => '109400000042',
            'first_name' => 'Juan',
            'last_name' => 'Dela Cruz',
            'email' => 'cor.student@example.test',
            'contact_number' => '09171234567',
            'status' => 'enrolled',
        ]);

        $student->academic()->create([
            'current_school_attended' => 'San Jose National High School',
            'strand_id' => $strand->id,
            'section_id' => $section->id,
            'grade_level' => '11',
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
            'general_average' => 92.00,
        ]);

        $student->requirement()->create([
            'hard_copies' => [],
            'photo_2x2' => 'students/109400000042/photo.png',
        ]);

        return $student;
    }

    private function corPayload(array $overrides = []): array
    {
        return array_replace_recursive([
            'info' => [
                'name' => 'Juan Dela Cruz',
                'strand' => 'STEM',
                'lrn' => '109400000042',
                'school_year' => '2026-2027',
                'term' => '1st',
                'student_number' => '26-00042',
                'grade_level' => '11',
                'section_name' => 'STEM-11A',
            ],
            'subjects' => [
                [
                    'code' => 'MATH11',
                    'desc' => 'General Mathematics',
                    'sched' => 'MWF 8:00-9:00',
                    'teacher' => 'Mr. Reyes',
                ],
            ],
            'fees' => [
                ['description' => 'Tuition Fee', 'amount' => 1500.00],
                ['description' => 'Miscellaneous Fee', 'amount' => 500.00],
            ],
            'total_fees' => 2000.00,
            'or_number' => 'HF-2611100042',
            'signatories' => [
                'adviser' => 'Ms. Santos',
                'finance' => 'Mr. Lim',
                'registrar' => 'Mrs. Cruz',
            ],
            'terms' => [
                'parent_name' => 'Maria Dela Cruz',
                'student_name' => 'Juan Dela Cruz',
            ],
        ], $overrides);
    }

    public function test_cor_endpoints_enforce_authentication_and_head_staff_rbac(): void
    {
        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $section = Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);
        $student = $this->createEnrolledStudent($strand, $section);

        // Unauthenticated -> 401
        $this->getJson("/api/students/{$student->id}/cor-data")->assertStatus(401);
        $this->postJson('/api/cor/generate-url', $this->corPayload())->assertStatus(401);

        // Admin blocked -> 403
        Sanctum::actingAs($this->createUser('admin', 'admin@example.test'));
        $this->getJson("/api/students/{$student->id}/cor-data")->assertStatus(403);
        $this->postJson('/api/cor/generate-url', $this->corPayload())->assertStatus(403);
    }

    public function test_get_cor_data_returns_matching_subjects_default_assessment_no_and_404_when_missing(): void
    {
        $stem = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $abm = Strand::create(['code' => 'ABM', 'description' => 'ABM']);
        $section = Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $stem->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);
        $student = $this->createEnrolledStudent($stem, $section);

        // Matching strand subject + core (null strand) subject
        $stemSub = Subject::create([
            'code' => 'PRECAL11',
            'description' => 'Pre-Calculus',
            'strand_id' => $stem->id,
            'grade_level' => '11',
            'term' => '1st',
        ]);
        $coreSub = Subject::create([
            'code' => 'GENMATH11',
            'description' => 'General Mathematics',
            'strand_id' => null,
            'grade_level' => '11',
            'term' => '1st',
        ]);
        // Non-matching subjects (different strand or different term)
        Subject::create([
            'code' => 'ABM11',
            'description' => 'Accounting 1',
            'strand_id' => $abm->id,
            'grade_level' => '11',
            'term' => '1st',
        ]);
        Subject::create([
            'code' => 'STEM11-T2',
            'description' => 'Basic Calculus',
            'strand_id' => $stem->id,
            'grade_level' => '11',
            'term' => '2nd',
        ]);

        Sanctum::actingAs($this->createUser('staff', 'staff@example.test'));

        // Missing student -> 404
        $this->getJson('/api/students/00000000-0000-0000-0000-000000000000/cor-data')
            ->assertStatus(404);

        $expectedOr = 'HF-'.now()->format('y').'11100042';

        $response = $this->getJson("/api/students/{$student->id}/cor-data")
            ->assertStatus(200)
            ->assertJsonPath('student.id', $student->id)
            ->assertJsonPath('default_or', $expectedOr)
            ->assertJsonCount(2, 'suggested_subjects');

        $codes = array_column($response->json('suggested_subjects'), 'code');
        $this->assertContains($stemSub->code, $codes);
        $this->assertContains($coreSub->code, $codes);
        $photoUrl = (string) $response->json('photo_url');
        $this->assertStringContainsString("/api/files/student/{$student->id}/photo_2x2", $photoUrl);
        $this->assertStringContainsString('signature=', $photoUrl);
    }

    public function test_generate_url_enforces_grade12_third_term_category_rules_and_streams_signed_pdf(): void
    {
        $head = $this->createUser('head', 'head@example.test');
        Sanctum::actingAs($head);

        // Grade 12 3rd Term without category -> 422
        $this->postJson('/api/cor/generate-url', $this->corPayload([
            'info' => ['grade_level' => '12', 'term' => '3rd'],
        ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['category']);

        // Grade 12 3rd Term pursuing higher education without course -> 422
        $this->postJson('/api/cor/generate-url', $this->corPayload([
            'info' => ['grade_level' => '12', 'term' => '3rd'],
            'category' => 'Pursuing Higher Education',
        ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['course']);

        // Valid Grade 12 3rd Term generates signed URL and logs activity
        $res = $this->postJson('/api/cor/generate-url', $this->corPayload([
            'info' => ['grade_level' => '12', 'term' => '3rd'],
            'category' => 'Pursuing Higher Education',
            'course' => 'BS Computer Science',
        ]))
            ->assertStatus(200)
            ->assertJsonStructure(['url']);

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $head->id,
            'action' => 'export_pdf',
        ]);

        // Unsigned COR print request is rejected (403)
        $this->get('/api/print/cor/some-temp-id')->assertStatus(403);

        // Signed URL with missing cache key -> 404
        $expiredCacheUrl = URL::temporarySignedRoute('cor.print', now()->addMinutes(5), ['id' => 'missing-key']);
        $this->get($expiredCacheUrl)->assertStatus(404);

        // Valid signed URL renders actual COR PDF
        $pdfRes = $this->get($res->json('url'));
        $pdfRes->assertStatus(200);
        $this->assertStringContainsString('application/pdf', (string) $pdfRes->headers->get('Content-Type'));
        $this->assertStringStartsWith('%PDF-', $pdfRes->getContent());
    }
}
