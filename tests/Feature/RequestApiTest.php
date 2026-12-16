<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Mail\StudentRequest;
use App\Models\Request as DocumentRequest;
use App\Models\Strand;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RequestApiTest extends TestCase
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

    private function createStudent(string $firstName = 'Juan', string $lastName = 'Dela Cruz', string $lrn = '109500000001'): Student
    {
        $strand = Strand::first() ?? Strand::create(['code' => 'STEM', 'description' => 'STEM']);

        $student = Student::create([
            'student_number' => '26-'.substr($lrn, -5),
            'lrn' => $lrn,
            'first_name' => $firstName,
            'last_name' => $lastName,
            'email' => strtolower($firstName).substr($lrn, -3).'@example.test',
            'contact_number' => '09171234567',
            'status' => 'enrolled',
        ]);

        $student->academic()->create([
            'current_school_attended' => 'San Jose National High School',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'term' => '1st',
            'school_year' => '2026-2027',
            'learning_modality' => 'Face-to-Face',
        ]);

        return $student;
    }

    public function test_request_endpoints_enforce_authentication_and_head_staff_rbac(): void
    {
        $student = $this->createStudent();
        $docReq = DocumentRequest::create([
            'student_id' => $student->id,
            'type' => 'Good Moral Certificate',
            'purpose' => 'College Application',
            'status' => 'pending',
        ]);

        // Unauthenticated -> 401
        $this->getJson('/api/staff/requests')->assertStatus(401);
        $this->putJson("/api/staff/requests/{$docReq->id}/status", ['status' => 'released'])->assertStatus(401);
        $this->deleteJson("/api/staff/requests/{$docReq->id}")->assertStatus(401);
        $this->postJson('/api/staff/requests/bulk-delete', ['ids' => [$docReq->id]])->assertStatus(401);

        // Admin blocked -> 403
        Sanctum::actingAs($this->createUser('admin', 'admin@example.test'));
        $this->getJson('/api/staff/requests')->assertStatus(403);
        $this->putJson("/api/staff/requests/{$docReq->id}/status", ['status' => 'released'])->assertStatus(403);
        $this->deleteJson("/api/staff/requests/{$docReq->id}")->assertStatus(403);
        $this->postJson('/api/staff/requests/bulk-delete', ['ids' => [$docReq->id]])->assertStatus(403);
    }

    public function test_index_lists_requests_and_searches_by_type_and_student_full_name(): void
    {
        $juan = $this->createStudent('Juan', 'Dela Cruz', '109500000011');
        $maria = $this->createStudent('Maria', 'Reyes', '109500000012');

        $r1 = DocumentRequest::create([
            'student_id' => $juan->id,
            'type' => 'Form 137',
            'purpose' => 'Transfer',
            'status' => 'pending',
        ]);
        DocumentRequest::create([
            'student_id' => $maria->id,
            'type' => 'Good Moral Certificate',
            'purpose' => 'Scholarship',
            'status' => 'pending',
        ]);

        Sanctum::actingAs($this->createUser('staff', 'staff@example.test'));

        $this->getJson('/api/staff/requests')
            ->assertStatus(200)
            ->assertJsonPath('total', 2);

        $this->getJson('/api/staff/requests?search='.urlencode('Juan Dela Cruz'))
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $r1->id);

        $this->getJson('/api/staff/requests?search=Scholarship')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.type', 'Good Moral Certificate');
    }

    public function test_change_status_handles_release_audit_email_and_reset_without_email(): void
    {
        Mail::fake();

        $staff = $this->createUser('staff', 'staff@example.test');
        $student = $this->createStudent('Juan', 'Dela Cruz', '109500000021');
        $docReq = DocumentRequest::create([
            'student_id' => $student->id,
            'type' => 'Certificate of Enrollment',
            'purpose' => 'SSS Requirement',
            'status' => 'pending',
        ]);

        Sanctum::actingAs($staff);

        // Missing request -> 404
        $this->putJson('/api/staff/requests/00000000-0000-0000-0000-000000000000/status', [
            'status' => 'released',
        ])->assertStatus(404);

        // Validation error
        $this->putJson("/api/staff/requests/{$docReq->id}/status", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['status']);

        // Release request -> sets released_at, claimed_at, user_id, claimed_by, queues mail
        $this->putJson("/api/staff/requests/{$docReq->id}/status", [
            'status' => 'released',
            'claimed_by' => 'Maria Dela Cruz (Mother)',
        ])
            ->assertStatus(200)
            ->assertJsonPath('new_status', 'released');

        $docReq->refresh();
        $this->assertSame('released', $docReq->status);
        $this->assertSame('pending', $docReq->previous_status);
        $this->assertSame($staff->id, $docReq->user_id);
        $this->assertSame('Maria Dela Cruz (Mother)', $docReq->claimed_by);
        $this->assertNotNull($docReq->released_at);
        $this->assertNotNull($docReq->claimed_at);

        Mail::assertQueued(StudentRequest::class, fn (StudentRequest $mail) => $mail->hasTo($student->email));
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $staff->id,
            'action' => 'update',
        ]);

        // Reset -> reverts to previous_status, clears claim metadata, sends NO email
        Mail::fake();
        $this->putJson("/api/staff/requests/{$docReq->id}/status", ['status' => 'reset'])
            ->assertStatus(200)
            ->assertJsonPath('new_status', 'pending');

        $docReq->refresh();
        $this->assertSame('pending', $docReq->status);
        $this->assertNull($docReq->previous_status);
        $this->assertNull($docReq->released_at);
        $this->assertNull($docReq->claimed_at);
        $this->assertNull($docReq->user_id);
        $this->assertNull($docReq->claimed_by);
        Mail::assertNothingQueued();
    }

    public function test_destroy_and_bulk_delete_soft_delete_requests(): void
    {
        $head = $this->createUser('head', 'head@example.test');
        $student = $this->createStudent('Ana', 'Santos', '109500000031');

        $r1 = DocumentRequest::create(['student_id' => $student->id, 'type' => 'Form 137', 'status' => 'pending']);
        $r2 = DocumentRequest::create(['student_id' => $student->id, 'type' => 'Diploma Copy', 'status' => 'pending']);
        $r3 = DocumentRequest::create(['student_id' => $student->id, 'type' => 'Good Moral', 'status' => 'pending']);

        Sanctum::actingAs($head);

        // Missing -> 404
        $this->deleteJson('/api/staff/requests/00000000-0000-0000-0000-000000000000')
            ->assertStatus(404);

        // Single delete
        $this->deleteJson("/api/staff/requests/{$r1->id}")
            ->assertStatus(200);
        $this->assertSoftDeleted('requests', ['id' => $r1->id]);

        // Bulk delete
        $this->postJson('/api/staff/requests/bulk-delete', ['ids' => [$r2->id, $r3->id]])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully deleted 2 selected request(s).');

        $this->assertSoftDeleted('requests', ['id' => $r2->id]);
        $this->assertSoftDeleted('requests', ['id' => $r3->id]);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $head->id,
            'action' => 'bulk_delete',
            'description' => 'Bulk deleted 2 document request(s)',
        ]);
    }
}
