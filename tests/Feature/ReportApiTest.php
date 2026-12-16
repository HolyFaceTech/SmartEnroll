<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\ActivityLog;
use App\Models\EnrollmentSetting;
use App\Models\Maintenance;
use App\Models\Request as DocumentRequest;
use App\Models\Section;
use App\Models\Status;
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

class ReportApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        CheckMaintenanceMode::syncCache(false);
    }

    private function createUser(string $role, string $email, string $firstName = 'Test'): User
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

    private function seedCompleteReportFixtures(User $actor): array
    {
        EnrollmentSetting::create([
            'start_date' => now()->subDays(10)->format('Y-m-d'),
            'end_date' => now()->addDays(20)->format('Y-m-d'),
            'school_year' => '2026-2027',
            'term' => '1st',
        ]);

        Maintenance::create(['is_enabled' => false]);

        $strand = Strand::create([
            'code' => 'STEM',
            'description' => 'Science, Technology, Engineering, and Mathematics',
        ]);

        $section = Section::create([
            'name' => 'STEM-11A',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'capacity' => 40,
        ]);

        Subject::create([
            'code' => 'PRECAL11',
            'description' => 'Pre-Calculus',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'term' => '1st',
        ]);

        $student = Student::create([
            'student_number' => '26-00001',
            'lrn' => '109600000001',
            'first_name' => '=Juan',
            'last_name' => 'Dela Cruz',
            'email' => 'report.student@example.test',
            'contact_number' => '09171234567',
            'status' => 'enrolled',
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
            'section_id' => $section->id,
            'grade_level' => '11',
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
            'general_average' => 92.50,
        ]);

        $student->family()->create([
            'guardian_name' => 'Maria Dela Cruz',
            'guardian_occupation' => 'Teacher',
            'guardian_contact' => '09179876543',
        ]);

        // Empty hard_copies & digital paths ensures incomplete-requirements report has data
        $student->requirement()->create([
            'hard_copies' => [],
        ]);

        DocumentRequest::create([
            'student_id' => $student->id,
            'user_id' => $actor->id,
            'type' => 'Good Moral Certificate',
            'purpose' => 'Scholarship',
            'status' => 'released',
            'released_at' => now(),
            'claimed_at' => now(),
            'claimed_by' => 'Juan Dela Cruz',
        ]);

        Status::create([
            'name' => 'Routine Optimization',
            'description' => 'Running index checks',
            'status' => 'processing',
        ]);

        ActivityLog::create([
            'user_id' => $actor->id,
            'action' => 'login',
            'description' => 'Signed into system',
            'ip_address' => '127.0.0.1',
        ]);

        return [
            'strand' => $strand,
            'section' => $section,
            'student' => $student,
        ];
    }

    private function allReportPayloads(): array
    {
        $start = now()->subDays(7)->format('Y-m-d');
        $end = now()->addDay()->format('Y-m-d');

        return [
            'student-summary' => [
                'school_year' => '2026-2027',
                'report_type' => 'overview',
                'term' => 'all',
                'grade_level' => 'all',
            ],
            'school-masterlist' => [
                'school_year' => '2026-2027',
                'layout' => 'grouped',
                'term' => 'all',
                'grade_level' => 'all',
                'status' => 'all',
                'learning_modality' => 'all',
            ],
            'section-capacity' => [
                'grade_level' => 'all',
                'slot_status' => 'all',
            ],
            'incomplete-requirements' => [
                'school_year' => '2026-2027',
                'check_mode' => 'both',
                'grade_level' => 'all',
                'status' => 'all',
                'missing_doc' => 'all',
            ],
            'document-requests' => [
                'start_date' => $start,
                'end_date' => $end,
                'status' => 'all',
            ],
            'curriculum-checklist' => [
                'strand_id' => 'all',
                'grade_level' => 'all',
                'term' => 'all',
            ],
            'enrollment-trend' => [
                'school_year' => '2026-2027',
                'start_date' => $start,
                'end_date' => $end,
                'grouping' => 'daily',
                'grade_level' => 'all',
            ],
            'user-accounts' => [
                'role' => 'all',
                'status' => 'all',
                'verification' => 'all',
            ],
            'staff-activity' => [
                'start_date' => $start,
                'end_date' => $end,
                'role' => 'all',
            ],
            'system-health' => [
                'start_date' => $start,
                'end_date' => $end,
                'system_status' => 'all',
            ],
        ];
    }

    public function test_reports_meta_enforces_auth_and_returns_role_scoped_allowed_reports(): void
    {
        $this->getJson('/api/reports/meta')->assertStatus(401);

        $admin = $this->createUser('admin', 'admin@example.test', 'Admin');
        $head = $this->createUser('head', 'head@example.test', 'Head');
        $staff = $this->createUser('staff', 'staff@example.test', 'Staff');
        $this->seedCompleteReportFixtures($staff);

        // Staff: 6 allowed reports, empty activity_actions
        Sanctum::actingAs($staff);
        $this->getJson('/api/reports/meta')
            ->assertStatus(200)
            ->assertJsonCount(6, 'allowed_reports')
            ->assertJsonCount(0, 'activity_actions');

        // Head: 9 allowed reports (excludes system-health)
        Sanctum::actingAs($head);
        $headMeta = $this->getJson('/api/reports/meta')
            ->assertStatus(200)
            ->assertJsonCount(9, 'allowed_reports');
        $this->assertNotContains('system-health', $headMeta->json('allowed_reports'));

        // Admin: all 10 allowed reports + populated metadata
        Sanctum::actingAs($admin);
        $this->getJson('/api/reports/meta')
            ->assertStatus(200)
            ->assertJsonCount(10, 'allowed_reports')
            ->assertJsonPath('active_setting.school_year', '2026-2027')
            ->assertJsonStructure([
                'active_setting',
                'school_years',
                'strands',
                'sections',
                'document_types',
                'staff_users',
                'activity_actions',
                'allowed_reports',
            ]);
    }

    public function test_reports_enforce_rbac_unknown_type_404_and_empty_dataset_422(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test', 'Admin');
        $head = $this->createUser('head', 'head@example.test', 'Head');
        $staff = $this->createUser('staff', 'staff@example.test', 'Staff');
        $payloads = $this->allReportPayloads();

        // Unauthenticated -> 401
        $this->postJson('/api/reports/student-summary/pdf', $payloads['student-summary'])->assertStatus(401);
        $this->postJson('/api/reports/student-summary/csv', $payloads['student-summary'])->assertStatus(401);

        // Unknown report type -> 404
        Sanctum::actingAs($admin);
        $this->postJson('/api/reports/nonexistent-report/pdf', [])->assertStatus(404);
        $this->postJson('/api/reports/nonexistent-report/csv', [])->assertStatus(404);

        // Empty dataset -> 422
        $this->postJson('/api/reports/student-summary/pdf', $payloads['student-summary'])->assertStatus(422);
        $this->postJson('/api/reports/student-summary/csv', $payloads['student-summary'])->assertStatus(422);

        // Staff blocked from management/admin reports -> 403
        Sanctum::actingAs($staff);
        foreach (['enrollment-trend', 'user-accounts', 'staff-activity', 'system-health'] as $restricted) {
            $this->postJson("/api/reports/{$restricted}/pdf", $payloads[$restricted])->assertStatus(403);
            $this->postJson("/api/reports/{$restricted}/csv", $payloads[$restricted])->assertStatus(403);
        }

        // Head blocked from system-health (403) and cannot filter role=admin (422)
        Sanctum::actingAs($head);
        $this->postJson('/api/reports/system-health/pdf', $payloads['system-health'])->assertStatus(403);
        $this->postJson('/api/reports/user-accounts/csv', ['role' => 'admin'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['role']);
    }

    public function test_all_ten_reports_generate_valid_signed_pdfs_and_enforce_signature_checks(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test', 'Admin');
        $staff = $this->createUser('staff', 'staff@example.test', 'Staff');
        $this->seedCompleteReportFixtures($staff);

        Sanctum::actingAs($admin);

        // Unsigned report download is rejected (403)
        $this->get('/api/download/report/fake-token')->assertStatus(403);

        // Signed URL with expired/missing cache token returns 404
        $missingTokenUrl = URL::temporarySignedRoute('reports.download.pdf', now()->addMinutes(5), ['token' => 'missing-token']);
        $this->get($missingTokenUrl)->assertStatus(404);

        foreach ($this->allReportPayloads() as $type => $filters) {
            $res = $this->postJson("/api/reports/{$type}/pdf", $filters)
                ->assertStatus(200)
                ->assertJsonStructure(['message', 'url']);

            $pdfRes = $this->get($res->json('url'));
            $pdfRes->assertStatus(200);
            $this->assertStringContainsString('application/pdf', (string) $pdfRes->headers->get('Content-Type'));
            $this->assertStringStartsWith('%PDF-', $pdfRes->getContent(), "Failed PDF rendering for report: {$type}");
        }

        $this->assertSame(10, ActivityLog::where('user_id', $admin->id)->where('action', 'export_pdf')->count());
    }

    public function test_all_ten_reports_export_valid_csv_with_bom_and_formula_sanitization(): void
    {
        $admin = $this->createUser('admin', 'admin@example.test', 'Admin');
        $staff = $this->createUser('staff', 'staff@example.test', 'Staff');
        $this->seedCompleteReportFixtures($staff);

        Sanctum::actingAs($admin);

        foreach ($this->allReportPayloads() as $type => $filters) {
            $res = $this->post("/api/reports/{$type}/csv", $filters, ['Accept' => 'application/json']);
            $res->assertStatus(200);
            $this->assertStringContainsString('text/csv', (string) $res->headers->get('Content-Type'));

            $csv = $res->streamedContent();
            $this->assertStringStartsWith("\xEF\xBB\xBF", $csv, "Missing UTF-8 BOM for report: {$type}");
            $this->assertStringContainsString('HOLY FACE OF JESUS LYCEUM OF SAN JOSE INC.', $csv);

            if ($type === 'school-masterlist') {
                // Verify CSV formula injection sanitization on student first_name "=Juan"
                $this->assertStringContainsString("'=Juan", $csv);
            }
        }

        $this->assertSame(10, ActivityLog::where('user_id', $admin->id)->where('action', 'export_csv')->count());
    }
}
