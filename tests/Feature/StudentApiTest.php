<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Mail\StudentApplication;
use App\Mail\StudentUpdated;
use App\Models\Section;
use App\Models\Strand;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentApiTest extends TestCase
{
    use RefreshDatabase;

    private array $cleanupLrns = [];

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        CheckMaintenanceMode::syncCache(false);
    }

    protected function tearDown(): void
    {
        foreach ($this->cleanupLrns as $lrn) {
            $dir = storage_path("app/public/students/{$lrn}");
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

    private function validPayload(Strand $strand, ?Section $section = null, array $overrides = []): array
    {
        $lrn = $overrides['lrn'] ?? '999900000001';
        $this->cleanupLrns[] = $lrn;

        return array_merge([
            'lrn' => $lrn,
            'email' => 'student1@example.test',
            'first_name' => 'Juan',
            'middle_name' => 'Santos',
            'last_name' => 'Dela Cruz',
            'suffix' => null,
            'contact_number' => '09171234567',
            'status' => 'pending',
            'date_of_birth' => '2009-05-10',
            'gender' => 'Male',
            'civil_status' => 'Single',
            'citizenship' => 'Filipino',
            'religion' => 'Catholic',
            'place_of_birth' => 'Manila',
            'home_address' => '123 Main St., San Jose',
            'provincial_address' => 'Rizal',
            'guardian_name' => 'Maria Dela Cruz',
            'guardian_occupation' => 'Teacher',
            'guardian_contact' => '09179876543',
            'current_school_attended' => 'San Jose National High School',
            'strand_id' => $strand->id,
            'section_id' => $section?->id,
            'grade_level' => '11',
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
            'general_average' => 91.50,
            'requirements' => json_encode(['psa' => true]),
        ], $overrides);
    }

    private function createStudentRecord(Strand $strand, ?Section $section = null, array $overrides = []): Student
    {
        $suffix = (string) rand(100000, 999999);
        $lrn = $overrides['lrn'] ?? '999900'.$suffix;
        $this->cleanupLrns[] = $lrn;

        $student = Student::create([
            'student_number' => $overrides['student_number'] ?? null,
            'lrn' => $lrn,
            'first_name' => $overrides['first_name'] ?? 'Juan',
            'middle_name' => $overrides['middle_name'] ?? 'Santos',
            'last_name' => $overrides['last_name'] ?? 'Dela Cruz',
            'suffix' => $overrides['suffix'] ?? null,
            'email' => $overrides['email'] ?? "student{$suffix}@example.test",
            'contact_number' => '09171234567',
            'status' => $overrides['status'] ?? 'pending',
        ]);

        $student->profile()->create([
            'date_of_birth' => '2009-05-10',
            'gender' => 'Male',
            'place_of_birth' => 'Manila',
            'citizenship' => 'Filipino',
            'civil_status' => 'Single',
            'religion' => 'Catholic',
            'home_address' => '123 Main St., San Jose',
        ]);

        $student->academic()->create([
            'current_school_attended' => 'San Jose National High School',
            'strand_id' => $strand->id,
            'section_id' => $section?->id,
            'grade_level' => $overrides['grade_level'] ?? '11',
            'term' => $overrides['term'] ?? '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
            'general_average' => 91.50,
        ]);

        $student->family()->create([
            'guardian_name' => 'Maria Dela Cruz',
            'guardian_occupation' => 'Teacher',
            'guardian_contact' => '09179876543',
        ]);

        $student->requirement()->create([
            'hard_copies' => [],
        ]);

        return $student;
    }

    public function test_student_endpoints_enforce_authentication_and_head_staff_rbac(): void
    {
        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $student = $this->createStudentRecord($strand);

        // Unauthenticated -> 401
        $this->getJson('/api/students')->assertStatus(401);
        $this->postJson('/api/students', [])->assertStatus(401);
        $this->putJson("/api/students/{$student->id}", [])->assertStatus(401);
        $this->putJson("/api/students/{$student->id}/status", ['status' => 'pending'])->assertStatus(401);
        $this->deleteJson("/api/students/{$student->id}")->assertStatus(401);
        $this->postJson('/api/students/bulk-delete', ['ids' => [$student->id]])->assertStatus(401);
        $this->postJson('/api/students/import', [])->assertStatus(401);

        // Admin blocked -> 403
        Sanctum::actingAs($this->createUser('admin', 'admin@example.test'));
        $this->getJson('/api/students')->assertStatus(403);
        $this->postJson('/api/students', $this->validPayload($strand))->assertStatus(403);
        $this->putJson("/api/students/{$student->id}", $this->validPayload($strand))->assertStatus(403);
        $this->putJson("/api/students/{$student->id}/status", ['status' => 'on hold'])->assertStatus(403);
        $this->deleteJson("/api/students/{$student->id}")->assertStatus(403);
        $this->postJson('/api/students/bulk-delete', ['ids' => [$student->id]])->assertStatus(403);
        $this->postJson('/api/students/import', [])->assertStatus(403);
    }

    public function test_index_lists_students_and_supports_full_name_and_last_first_search(): void
    {
        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $juan = $this->createStudentRecord($strand, null, [
            'first_name' => 'Juan',
            'middle_name' => 'Santos',
            'last_name' => 'Dela Cruz',
            'lrn' => '999900000101',
        ]);
        $this->createStudentRecord($strand, null, [
            'first_name' => 'Maria',
            'last_name' => 'Reyes',
            'lrn' => '999900000102',
        ]);

        Sanctum::actingAs($this->createUser('staff', 'staff@example.test'));

        $this->getJson('/api/students')
            ->assertStatus(200)
            ->assertJsonPath('total', 2);

        $this->getJson('/api/students?search='.urlencode('Dela Cruz, Juan'))
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $juan->id);

        $this->getJson('/api/students?search=999900000101')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $juan->id);
    }

    public function test_store_validates_enforces_section_capacity_auto_generates_student_number_and_queues_email(): void
    {
        Storage::fake('public');
        Mail::fake();

        $staff = $this->createUser('staff', 'staff@example.test');
        Sanctum::actingAs($staff);

        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $section = Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 1,
        ]);

        // Enrolled without section -> 422
        $this->postJson('/api/students', $this->validPayload($strand, null, [
            'lrn' => '999900000201',
            'email' => 'nosec@example.test',
            'status' => 'enrolled',
        ]))->assertStatus(422);

        // Graduate before Grade 12 3rd Term -> 422
        $this->postJson('/api/students', $this->validPayload($strand, $section, [
            'lrn' => '999900000202',
            'email' => 'earlygrad@example.test',
            'status' => 'graduate',
            'grade_level' => '11',
            'term' => '1st',
        ]))->assertStatus(422);

        // Valid enrolled student with PDF upload -> auto-generates YY-00001
        $pdfBytes = "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF";
        $createRes = $this->post('/api/students', array_merge(
            $this->validPayload($strand, $section, [
                'lrn' => '999900000203',
                'email' => 'enrolled1@example.test',
                'status' => 'enrolled',
            ]),
            ['file_psa' => UploadedFile::fake()->createWithContent('psa.pdf', $pdfBytes)]
        ), ['Accept' => 'application/json']);

        $createRes->assertStatus(201)
            ->assertJsonPath('student.status', 'enrolled');

        $expectedPrefix = date('y').'-00001';
        $this->assertSame($expectedPrefix, $createRes->json('student.student_number'));
        $this->assertNotNull($createRes->json('student.requirement.psa'));
        Storage::disk('public')->assertExists($createRes->json('student.requirement.psa'));

        Mail::assertQueued(StudentApplication::class, fn (StudentApplication $mail) => $mail->hasTo('enrolled1@example.test'));

        // Second enrolled student in same capacity-1 section -> 422 FULL
        $this->postJson('/api/students', $this->validPayload($strand, $section, [
            'lrn' => '999900000204',
            'email' => 'overflow@example.test',
            'status' => 'enrolled',
        ]))
            ->assertStatus(422)
            ->assertJsonPath('message', 'FAILED: The selected section is FULL.');
    }

    public function test_update_tracks_changes_assigns_student_number_on_enroll_and_queues_update_email(): void
    {
        Storage::fake('public');
        Mail::fake();

        $head = $this->createUser('head', 'head@example.test');
        Sanctum::actingAs($head);

        $stem = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $abm = Strand::create(['code' => 'ABM', 'description' => 'ABM']);
        $abmSec = Section::create([
            'name' => 'ABM-11A',
            'strand_id' => $abm->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);

        $student = $this->createStudentRecord($stem, null, [
            'lrn' => '999900000301',
            'email' => 'update.me@example.test',
            'status' => 'pending',
        ]);

        // Update strand, section, and enroll student
        $response = $this->putJson("/api/students/{$student->id}", $this->validPayload($abm, $abmSec, [
            'lrn' => '999900000301',
            'email' => 'update.me@example.test',
            'first_name' => 'Juanito',
            'status' => 'enrolled',
        ]));

        $response->assertStatus(200)
            ->assertJsonPath('message', 'Student updated successfully.')
            ->assertJsonPath('student.first_name', 'Juanito')
            ->assertJsonPath('student.status', 'enrolled');

        $student->refresh();
        $this->assertSame('pending', $student->previous_status);
        $this->assertNotNull($student->student_number);
        $this->assertSame($abm->id, $student->academic->strand_id);
        $this->assertSame($abmSec->id, $student->academic->section_id);

        Mail::assertQueued(StudentUpdated::class, fn (StudentUpdated $mail) => $mail->hasTo('update.me@example.test'));
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $head->id,
            'action' => 'update',
        ]);
    }

    public function test_change_status_handles_term_progression_released_and_reset(): void
    {
        Mail::fake();

        $staff = $this->createUser('staff', 'staff@example.test');
        Sanctum::actingAs($staff);

        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $section = Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);

        // Pending without section cannot be enrolled -> 422
        $noSecStudent = $this->createStudentRecord($strand, null, [
            'lrn' => '999900000401',
            'status' => 'pending',
        ]);
        $this->putJson("/api/students/{$noSecStudent->id}/status", ['status' => 'enrolled'])
            ->assertStatus(422);

        // Grade 11 1st Term pending student with section -> enrolled (generates student_number)
        $student = $this->createStudentRecord($strand, $section, [
            'lrn' => '999900000402',
            'email' => 'progress@example.test',
            'status' => 'pending',
            'grade_level' => '11',
            'term' => '1st',
        ]);

        $this->putJson("/api/students/{$student->id}/status", ['status' => 'enrolled'])
            ->assertStatus(200)
            ->assertJsonPath('new_status', 'enrolled');

        $student->refresh();
        $this->assertNotNull($student->student_number);

        // Cleared progression: G11 1st -> G11 2nd -> G11 3rd -> G12 1st (pending, section_id null)
        $this->putJson("/api/students/{$student->id}/status", ['status' => 'cleared'])
            ->assertStatus(200)
            ->assertJsonPath('new_status', 'enrolled');
        $this->assertSame('2nd', $student->academic()->first()->term);

        $this->putJson("/api/students/{$student->id}/status", ['status' => 'cleared'])
            ->assertStatus(200)
            ->assertJsonPath('new_status', 'enrolled');
        $this->assertSame('3rd', $student->academic()->first()->term);

        $this->putJson("/api/students/{$student->id}/status", ['status' => 'cleared'])
            ->assertStatus(200)
            ->assertJsonPath('new_status', 'pending');
        $acad = $student->academic()->first();
        $this->assertSame('12', $acad->grade_level);
        $this->assertSame('1st', $acad->term);
        $this->assertNull($acad->section_id);

        // Grade 12 3rd Term cleared -> graduate
        $acad->update(['term' => '3rd']);
        $this->putJson("/api/students/{$student->id}/status", ['status' => 'cleared'])
            ->assertStatus(200)
            ->assertJsonPath('new_status', 'graduate');

        // Released sets released_by & released_at; Reset reverts to previous_status without sending mail
        $this->putJson("/api/students/{$student->id}/status", ['status' => 'released'])
            ->assertStatus(200)
            ->assertJsonPath('new_status', 'released');

        $student->refresh();
        $this->assertNotNull($student->released_by);
        $this->assertNotNull($student->released_at);

        Mail::fake(); // Reset mail counter before testing reset
        $this->putJson("/api/students/{$student->id}/status", ['status' => 'reset'])
            ->assertStatus(200)
            ->assertJsonPath('new_status', 'graduate');

        $student->refresh();
        $this->assertNull($student->released_by);
        $this->assertNull($student->released_at);
        Mail::assertNothingQueued();
    }

    public function test_destroy_and_bulk_delete_soft_delete_students(): void
    {
        $head = $this->createUser('head', 'head@example.test');
        Sanctum::actingAs($head);

        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $s1 = $this->createStudentRecord($strand, null, ['lrn' => '999900000501']);
        $s2 = $this->createStudentRecord($strand, null, ['lrn' => '999900000502']);
        $s3 = $this->createStudentRecord($strand, null, ['lrn' => '999900000503']);

        // Missing -> 404
        $this->deleteJson('/api/students/00000000-0000-0000-0000-000000000000')
            ->assertStatus(404);

        // Single delete
        $this->deleteJson("/api/students/{$s1->id}")
            ->assertStatus(200);
        $this->assertSoftDeleted('students', ['id' => $s1->id]);

        // Bulk delete
        $this->postJson('/api/students/bulk-delete', ['ids' => [$s2->id, $s3->id]])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully deleted 2 student(s).');

        $this->assertSoftDeleted('students', ['id' => $s2->id]);
        $this->assertSoftDeleted('students', ['id' => $s3->id]);
    }

    public function test_import_students_validates_mismatches_rolls_back_and_imports_valid_csv(): void
    {
        Storage::fake('public');

        $staff = $this->createUser('staff', 'staff@example.test');
        Sanctum::actingAs($staff);

        $stem = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $stem->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);

        $headers = implode(',', [
            'student_number', 'lrn', 'first_name', 'last_name', 'middle_name', 'suffix', 'email', 'contact_number', 'status',
            'date_of_birth', 'gender', 'place_of_birth', 'citizenship', 'civil_status', 'religion', 'home_address', 'provincial_address',
            'current_school_attended', 'strand_code', 'section_name', 'grade_level', 'term', 'school_year', 'learning_modality', 'general_average',
            'employer_name', 'employer_contact', 'father_name', 'father_occupation', 'father_contact',
            'mother_name', 'mother_occupation', 'mother_contact', 'guardian_name', 'guardian_occupation', 'guardian_contact',
        ]);

        // Missing columns -> 422
        $this->post('/api/students/import', [
            'file' => UploadedFile::fake()->createWithContent('bad.csv', "lrn,first_name\n999900000601,Test"),
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'missing_columns']);

        // Grade level mismatch with STEM-11A (Grade 11 section given Grade 12 student) -> 422 & rollback
        $mismatchRow = '26-90001,999900000601,Pedro,Cruz,,,pedro@example.test,09171112222,enrolled,2009-01-10,Male,Manila,Filipino,Single,Catholic,San Jose,,SJHS,STEM,STEM-11A,12,1st,2026-2027,Face-to-Face,90.50,,,,,,,,,Ana Cruz,Nurse,09173334444';
        $this->post('/api/students/import', [
            'file' => UploadedFile::fake()->createWithContent('mismatch.csv', "{$headers}\n{$mismatchRow}"),
        ], ['Accept' => 'application/json'])->assertStatus(422);

        $this->assertDatabaseMissing('students', ['lrn' => '999900000601']);

        // Valid CSV imports cleanly
        $this->cleanupLrns[] = '999900000602';
        $validRow = '26-90002,999900000602,Liza,Mendoza,,,liza@example.test,09171112222,enrolled,2009-02-15,Female,Manila,Filipino,Single,Catholic,San Jose,,SJHS,STEM,STEM-11A,11,1st,2026-2027,Face-to-Face,93.00,,,,,,,,,Rosa Mendoza,Teacher,09173334444';

        $this->post('/api/students/import', [
            'file' => UploadedFile::fake()->createWithContent('students.csv', "{$headers}\n{$validRow}"),
        ], ['Accept' => 'application/json'])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully imported 1 valid student records.');

        $this->assertDatabaseHas('students', [
            'lrn' => '999900000602',
            'student_number' => '26-90002',
            'status' => 'enrolled',
        ]);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $staff->id,
            'action' => 'import_csv',
        ]);
    }
}
