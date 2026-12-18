<?php

namespace Tests\Feature;

use App\Mail\ResetPassword;
use App\Mail\StudentApplication;
use App\Mail\StudentRequest;
use App\Mail\StudentUpdated;
use App\Mail\UserCredentials;
use App\Mail\UserUpdated;
use App\Mail\VerifyEmail;
use App\Models\Request as DocumentRequest;
use App\Models\Section;
use App\Models\Strand;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class MailRenderingTest extends TestCase
{
    use RefreshDatabase;

    private function createUser(array $overrides = []): User
    {
        return User::create(array_merge([
            'first_name' => 'Maria',
            'last_name' => 'Reyes',
            'middle_name' => 'Clara',
            'email' => 'maria@example.test',
            'password' => Hash::make('Password!123'),
            'role' => 'staff',
            'status' => 'active',
            'email_verified_at' => now(),
        ], $overrides));
    }

    private function createStudent(array $overrides = []): Student
    {
        $strand = Strand::first() ?? Strand::create([
            'code' => 'STEM',
            'description' => 'Science, Technology, Engineering, and Mathematics',
        ]);

        $section = Section::first() ?? Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);

        $student = Student::create(array_merge([
            'student_number' => '26-00001',
            'lrn' => '109700000001',
            'first_name' => 'Juan',
            'middle_name' => 'Santos',
            'last_name' => 'Dela Cruz',
            'suffix' => 'Jr.',
            'email' => 'juan@example.test',
            'contact_number' => '09171234567',
            'status' => 'enrolled',
        ], $overrides));

        $student->academic()->create([
            'current_school_attended' => 'San Jose National High School',
            'strand_id' => $strand->id,
            'section_id' => $section->id,
            'grade_level' => '11',
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
            'general_average' => 92.50,
        ]);

        $student->requirement()->create([
            'hard_copies' => [
                'psa' => true,
                'card' => false,
                'saf_annex_e_g11' => false,
            ],
        ]);

        return $student->load(['academic.strand', 'academic.section', 'requirement']);
    }

    public function test_verify_email_and_reset_password_mailables_render_cleanly(): void
    {
        $user = $this->createUser();

        $verifyMail = new VerifyEmail($user, 'https://smartenroll.test/api/email/verify/123');
        $verifyMail->assertHasSubject('Verify Your Email Address | SmartEnroll');
        $verifyMail->assertSeeInHtml('MARIA REYES');
        $verifyMail->assertSeeInHtml('https://smartenroll.test/api/email/verify/123');

        $resetMail = new ResetPassword($user, 'https://smartenroll.test/password-reset/token-abc');
        $resetMail->assertHasSubject('Password Reset Request | SmartEnroll');
        $resetMail->assertSeeInHtml('MARIA REYES');
        $resetMail->assertSeeInHtml('https://smartenroll.test/password-reset/token-abc');
    }

    public function test_user_credentials_and_user_updated_mailables_render_cleanly(): void
    {
        $activeUser = $this->createUser(['role' => 'head', 'status' => 'active']);

        $credsMail = new UserCredentials(
            $activeUser,
            'https://smartenroll.test/verify',
            'https://smartenroll.test/password-reset/token-123?email=maria%40example.test'
        );
        $credsMail->assertHasSubject('Welcome to SmartEnroll - Activate Your Account');
        $credsMail->assertSeeInHtml('MARIA REYES');
        $credsMail->assertSeeInHtml('HEAD');
        $credsMail->assertSeeInHtml('https://smartenroll.test/verify');
        $credsMail->assertSeeInHtml('https://smartenroll.test/password-reset/token-123');

        $inactiveUser = $this->createUser([
            'email' => 'inactive@example.test',
            'status' => 'inactive',
        ]);

        $updatedMail = new UserUpdated($inactiveUser, [
            'role' => 'staff',
            'status' => 'inactive',
            'password' => 'Updated (hidden for security)',
        ]);
        $updatedMail->assertHasSubject('Account Information Updated');
        $updatedMail->assertSeeInHtml('MARIA REYES');
        $updatedMail->assertSeeInHtml('UPDATED (HIDDEN FOR SECURITY)');
        $updatedMail->assertSeeInHtml('INACTIVE');
        $updatedMail->assertDontSeeInHtml('NewSecret!2026');
    }

    public function test_student_application_and_student_updated_mailables_render_cleanly(): void
    {
        $enrolledStudent = $this->createStudent(['status' => 'enrolled']);

        $appMail = new StudentApplication($enrolledStudent);
        $appMail->assertHasSubject('Application Status | SmartEnroll');
        $appMail->assertSeeInHtml('JUAN');
        $appMail->assertSeeInHtml('109700000001');
        $appMail->assertSeeInHtml('STEM');
        $appMail->assertSeeInHtml('STEM-11A');
        $appMail->assertSeeInHtml('SAF Annex E & F (Grade 11)');

        $releasedStudent = $this->createStudent([
            'lrn' => '109700000002',
            'student_number' => '26-00002',
            'email' => 'released@example.test',
            'status' => 'released',
            'released_by' => 'Admin Registrar',
            'released_at' => now(),
        ]);

        $updateMail = new StudentUpdated($releasedStudent, [
            'Status' => ['old' => 'ENROLLED', 'new' => 'RELEASED'],
            'Strand' => ['old' => 'ABM', 'new' => 'STEM'],
        ]);
        $updateMail->assertHasSubject('Student Information Updated | SmartEnroll');
        $updateMail->assertSeeInHtml('ADMIN REGISTRAR');
        $updateMail->assertSeeInHtml('ENROLLED');
        $updateMail->assertSeeInHtml('RELEASED');
        $updateMail->assertSeeInHtml('ABM');
    }

    public function test_student_request_mailable_renders_pending_and_released_states(): void
    {
        $student = $this->createStudent();

        $pendingReq = DocumentRequest::create([
            'student_id' => $student->id,
            'type' => 'Form 137',
            'purpose' => 'College Transfer',
            'status' => 'pending',
        ]);

        $pendingMail = new StudentRequest($student, $pendingReq);
        $pendingMail->assertHasSubject('Document Request Status | SmartEnroll');
        $pendingMail->assertSeeInHtml('FORM 137');
        $pendingMail->assertSeeInHtml('College Transfer');
        $pendingMail->assertSeeInHtml('PENDING');

        $releasedReq = DocumentRequest::create([
            'student_id' => $student->id,
            'type' => 'Good Moral Certificate',
            'purpose' => 'Scholarship',
            'status' => 'released',
            'released_at' => now(),
            'claimed_at' => now(),
            'claimed_by' => 'Elena Dela Cruz',
        ]);

        $releasedMail = new StudentRequest($student, $releasedReq);
        $releasedMail->assertHasSubject('Document Request Status | SmartEnroll');
        $releasedMail->assertSeeInHtml('GOOD MORAL CERTIFICATE');
        $releasedMail->assertSeeInHtml('RELEASED');
        $releasedMail->assertSeeInHtml('ELENA DELA CRUZ');
    }
}
