<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Mail\StudentApplication;
use App\Mail\StudentRequest;
use App\Models\EnrollmentSetting;
use App\Models\Section;
use App\Models\Strand;
use App\Models\Student;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PublicApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        CheckMaintenanceMode::syncCache(false);
        config()->set('services.recaptcha.secret', 'test-recaptcha-secret');
    }

    private function createOpenSetting(): EnrollmentSetting
    {
        return EnrollmentSetting::create([
            'start_date' => now()->subDays(5)->format('Y-m-d'),
            'end_date' => now()->addDays(15)->format('Y-m-d'),
            'school_year' => '2026-2027',
            'term' => '1st',
        ]);
    }

    private function createStudentFixture(array $overrides = []): Student
    {
        $strand = $overrides['strand'] ?? Strand::create([
            'code' => 'STEM',
            'description' => 'Science, Technology, Engineering, and Mathematics',
        ]);

        $section = array_key_exists('section', $overrides)
            ? $overrides['section']
            : Section::create([
                'name' => 'STEM-11A',
                'strand_id' => $strand->id,
                'grade_level' => '11',
                'capacity' => 40,
            ]);

        $student = Student::create([
            'student_number' => $overrides['student_number'] ?? '26-00001',
            'lrn' => $overrides['lrn'] ?? '100000000001',
            'first_name' => $overrides['first_name'] ?? 'Juan',
            'middle_name' => $overrides['middle_name'] ?? 'Santos',
            'last_name' => $overrides['last_name'] ?? 'Dela Cruz',
            'suffix' => $overrides['suffix'] ?? 'Jr.',
            'email' => $overrides['email'] ?? 'juan@example.test',
            'contact_number' => '09171234567',
            'status' => $overrides['status'] ?? 'enrolled',
        ]);

        $student->profile()->create([
            'date_of_birth' => $overrides['date_of_birth'] ?? '2009-05-10',
            'gender' => 'Male',
            'place_of_birth' => 'San Jose',
            'citizenship' => 'Filipino',
            'civil_status' => 'Single',
            'religion' => 'Catholic',
            'home_address' => '123 Main St., San Jose',
        ]);

        $student->academic()->create([
            'current_school_attended' => 'San Jose National High School',
            'strand_id' => $strand->id,
            'section_id' => $section?->id,
            'grade_level' => '11',
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
            'general_average' => 92.50,
        ]);

        $student->requirement()->create([
            'hard_copies' => ['psa'],
            'photo_2x2' => $overrides['photo_2x2'] ?? 'students/100000000001/photo.png',
        ]);

        return $student;
    }

    private function validEnrollmentPayload(Strand $strand, array $overrides = []): array
    {
        return array_merge([
            'lrn' => '109200123456',
            'email' => 'freshman@example.test',
            'last_name' => 'Reyes',
            'first_name' => 'Maria',
            'middle_name' => 'Clara',
            'suffix' => null,
            'contact_number' => '09171234567',
            'date_of_birth' => '2010-03-15',
            'gender' => 'Female',
            'civil_status' => 'Single',
            'citizenship' => 'Filipino',
            'religion' => 'Catholic',
            'place_of_birth' => 'Manila',
            'home_address' => '456 Rizal Ave.',
            'provincial_address' => 'Bulacan',
            'guardian_name' => 'Elena Reyes',
            'guardian_occupation' => 'Teacher',
            'guardian_contact' => '09179876543',
            'father_name' => 'Jose Reyes',
            'father_occupation' => 'Engineer',
            'father_contact' => '09171112222',
            'mother_name' => 'Elena Reyes',
            'mother_occupation' => 'Teacher',
            'mother_contact' => '09179876543',
            'strand_id' => $strand->id,
            'current_school_attended' => 'San Jose Junior High School',
            'learning_modality' => 'Face-to-Face',
            'general_average' => 91.25,
            'recaptcha_token' => 'valid-token',
        ], $overrides);
    }

    public function test_public_settings_returns_latest_enrollment_setting(): void
    {
        // No setting configured yet
        $this->getJson('/api/public/settings')
            ->assertStatus(200);

        $older = EnrollmentSetting::create([
            'start_date' => '2025-06-01',
            'end_date' => '2025-07-01',
            'school_year' => '2025-2026',
            'term' => '1st',
        ]);
        $older->timestamps = false;
        $older->forceFill(['created_at' => now()->subDays(10)])->saveQuietly();

        $latest = EnrollmentSetting::create([
            'start_date' => '2026-06-01',
            'end_date' => '2026-07-01',
            'school_year' => '2026-2027',
            'term' => '2nd',
        ]);

        $this->getJson('/api/public/settings')
            ->assertStatus(200)
            ->assertJsonPath('id', $latest->id)
            ->assertJsonPath('school_year', '2026-2027')
            ->assertJsonPath('term', '2nd');
    }

    public function test_public_strands_returns_only_active_strands(): void
    {
        $stem = Strand::create(['code' => 'STEM', 'description' => 'Science & Math']);
        $abm = Strand::create(['code' => 'ABM', 'description' => 'Accountancy & Business']);
        $deleted = Strand::create(['code' => 'GAS', 'description' => 'General Academic']);
        $deleted->delete();

        $response = $this->getJson('/api/public/strands')
            ->assertStatus(200)
            ->assertJsonCount(2);

        $codes = array_column($response->json(), 'code');
        $this->assertContains($stem->code, $codes);
        $this->assertContains($abm->code, $codes);
        $this->assertNotContains('GAS', $codes);
    }

    public function test_check_lrn_validates_distinguishes_freshmen_and_blocks_existing_students(): void
    {
        $this->createStudentFixture([
            'lrn' => '100000000001',
            'status' => 'enrolled',
        ]);

        // Validation error for invalid LRN length
        $this->postJson('/api/public/check-lrn', ['lrn' => '12345'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['lrn']);

        // New LRN -> Freshman eligible
        $this->postJson('/api/public/check-lrn', ['lrn' => '100000000099'])
            ->assertStatus(200)
            ->assertJson([
                'message' => 'Ready for enrollment.',
                'is_freshman' => true,
            ]);

        // Existing LRN -> Old student blocked (403)
        $this->postJson('/api/public/check-lrn', ['lrn' => '100000000001'])
            ->assertStatus(403)
            ->assertJson([
                'is_freshman' => false,
                'status' => 'enrolled',
            ]);
    }

    public function test_check_status_validates_handles_missing_and_returns_student_summary(): void
    {
        $this->createStudentFixture([
            'lrn' => '100000000001',
            'student_number' => '26-00001',
            'status' => 'enrolled',
        ]);

        // Validation error
        $this->postJson('/api/public/check-status', ['lrn' => 'abc'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['lrn']);

        // Missing LRN
        $this->postJson('/api/public/check-status', ['lrn' => '999999999999'])
            ->assertStatus(404)
            ->assertJsonPath('message', 'LRN not found in our records.');

        // Existing LRN
        $this->postJson('/api/public/check-status', ['lrn' => '100000000001'])
            ->assertStatus(200)
            ->assertJson([
                'student_number' => '26-00001',
                'lrn' => '100000000001',
                'first_name' => 'Juan',
                'last_name' => 'Dela Cruz',
                'status' => 'enrolled',
                'grade_level' => '11',
                'term' => '1st',
                'strand' => ['code' => 'STEM'],
                'section' => ['name' => 'STEM-11A'],
                'photo_2x2' => 'students/100000000001/photo.png',
            ]);
    }

    public function test_enroll_new_rejects_when_schedule_is_missing_or_closed(): void
    {
        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM Track']);

        // No enrollment settings at all
        $this->postJson('/api/public/enroll', $this->validEnrollmentPayload($strand))
            ->assertStatus(403)
            ->assertJsonPath('message', 'Enrollment is currently closed or in maintenance.');

        // Expired enrollment window
        EnrollmentSetting::create([
            'start_date' => now()->subDays(20)->format('Y-m-d'),
            'end_date' => now()->subDays(5)->format('Y-m-d'),
            'school_year' => '2026-2027',
            'term' => '1st',
        ]);

        $this->postJson('/api/public/enroll', $this->validEnrollmentPayload($strand))
            ->assertStatus(403)
            ->assertJsonPath('message', 'Enrollment is currently closed or in maintenance.');
    }

    public function test_enroll_new_creates_complete_freshman_record_stores_uploads_and_queues_email(): void
    {
        Storage::fake('public');
        Mail::fake();
        Http::fake([
            'https://www.google.com/recaptcha/api/siteverify' => Http::response(['success' => true], 200),
        ]);

        $this->createOpenSetting();
        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM Track']);

        // Valid minimal PDF and 1x1 PNG bytes (no GD dependency needed)
        $pdfBytes = "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF";
        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');

        $payload = array_merge($this->validEnrollmentPayload($strand), [
            'file_psa' => UploadedFile::fake()->createWithContent('psa_birth.pdf', $pdfBytes),
            'file_picture' => UploadedFile::fake()->createWithContent('id_photo.png', $pngBytes),
        ]);

        $response = $this->post('/api/public/enroll', $payload, ['Accept' => 'application/json']);

        $response->assertStatus(201)
            ->assertJsonPath('message', 'Application submitted successfully!')
            ->assertJsonStructure(['message', 'student_id']);

        $student = Student::with(['profile', 'academic', 'family', 'requirement'])
            ->findOrFail($response->json('student_id'));

        $this->assertSame('109200123456', $student->lrn);
        $this->assertSame('pending', $student->status);
        $this->assertSame('Female', $student->profile->gender);
        $this->assertSame('11', $student->academic->grade_level);
        $this->assertSame('1st', $student->academic->term);
        $this->assertSame('2026-2027', $student->academic->school_year);
        $this->assertSame($strand->id, $student->academic->strand_id);
        $this->assertNull($student->academic->section_id);
        $this->assertSame('Elena Reyes', $student->family->guardian_name);

        $this->assertNotNull($student->requirement->psa);
        $this->assertNotNull($student->requirement->photo_2x2);
        Storage::disk('public')->assertExists($student->requirement->psa);
        Storage::disk('public')->assertExists($student->requirement->photo_2x2);

        Mail::assertQueued(StudentApplication::class, function (StudentApplication $mail) use ($student) {
            return $mail->hasTo($student->email);
        });
    }

    public function test_enroll_new_rejects_duplicate_lrn_and_email(): void
    {
        $this->createOpenSetting();
        $strand = Strand::create(['code' => 'ABM', 'description' => 'ABM Track']);

        $this->createStudentFixture([
            'lrn' => '109200123456',
            'email' => 'freshman@example.test',
            'strand' => $strand,
        ]);

        $this->postJson('/api/public/enroll', $this->validEnrollmentPayload($strand))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['lrn', 'email']);
    }

    public function test_verify_for_request_matches_lrn_and_date_of_birth(): void
    {
        $this->createStudentFixture([
            'lrn' => '100000000001',
            'student_number' => '26-00001',
            'date_of_birth' => '2009-05-10',
        ]);

        // Validation error
        $this->postJson('/api/public/verify-request', ['lrn' => '123', 'date_of_birth' => 'not-a-date'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['lrn', 'date_of_birth']);

        // Wrong date of birth -> 404
        $this->postJson('/api/public/verify-request', [
            'lrn' => '100000000001',
            'date_of_birth' => '2008-01-01',
        ])->assertStatus(404);

        // Matching LRN + DOB -> 200
        $this->postJson('/api/public/verify-request', [
            'lrn' => '100000000001',
            'date_of_birth' => '2009-05-10',
        ])
            ->assertStatus(200)
            ->assertJson([
                'first_name' => 'Juan',
                'middle_name' => 'Santos',
                'last_name' => 'Dela Cruz',
                'suffix' => 'Jr.',
                'full_name' => 'Juan Santos Dela Cruz Jr.',
                'student_number' => '26-00001',
                'strand_code' => 'STEM',
            ]);
    }

    public function test_submit_request_validates_checks_recaptcha_creates_request_and_queues_email(): void
    {
        Mail::fake();
        $student = $this->createStudentFixture([
            'lrn' => '100000000001',
            'email' => 'juan@example.test',
        ]);

        Http::fake([
            'https://www.google.com/recaptcha/api/siteverify' => Http::sequence()
                ->push(['success' => false], 200)
                ->push(['success' => true], 200)
                ->push(['success' => true], 200),
        ]);

        // Validation error
        $this->postJson('/api/public/submit-request', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['lrn', 'type', 'recaptcha_token']);

        // Failed reCAPTCHA
        $this->postJson('/api/public/submit-request', [
            'lrn' => '100000000001',
            'type' => 'Good Moral Certificate',
            'purpose' => 'College Application',
            'recaptcha_token' => 'bad-token',
        ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'CAPTCHA verification failed. Please try again.');

        // Unknown LRN -> 404
        $this->postJson('/api/public/submit-request', [
            'lrn' => '999999999999',
            'type' => 'Good Moral Certificate',
            'purpose' => 'College Application',
            'recaptcha_token' => 'valid-token',
        ])
            ->assertStatus(404)
            ->assertJsonPath('message', "LRN not found. Please visit the Registrar's Office.");

        // Valid submission creates pending DocumentRequest and queues email
        $this->postJson('/api/public/submit-request', [
            'lrn' => '100000000001',
            'type' => 'Form 137, Good Moral Certificate',
            'purpose' => 'Scholarship Application',
            'recaptcha_token' => 'valid-token',
        ])
            ->assertStatus(201)
            ->assertJsonPath('message', 'Request submitted successfully! We will process it shortly.');

        $this->assertDatabaseHas('requests', [
            'student_id' => $student->id,
            'type' => 'Form 137, Good Moral Certificate',
            'purpose' => 'Scholarship Application',
            'status' => 'pending',
        ]);

        Mail::assertQueued(StudentRequest::class, function (StudentRequest $mail) use ($student) {
            return $mail->hasTo($student->email);
        });
    }
}
