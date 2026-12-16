<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\Strand;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SubjectApiTest extends TestCase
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

    public function test_subject_endpoints_enforce_authentication_and_head_staff_rbac(): void
    {
        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM Track']);
        $subject = Subject::create([
            'code' => 'MATH101',
            'description' => 'General Mathematics',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'term' => '1st',
        ]);

        // Unauthenticated -> 401
        $this->getJson('/api/subjects')->assertStatus(401);
        $this->postJson('/api/subjects', [])->assertStatus(401);
        $this->putJson("/api/subjects/{$subject->id}", [])->assertStatus(401);
        $this->deleteJson("/api/subjects/{$subject->id}")->assertStatus(401);
        $this->postJson('/api/subjects/bulk-delete', ['ids' => [$subject->id]])->assertStatus(401);
        $this->postJson('/api/subjects/import', [])->assertStatus(401);

        // Admin blocked -> 403
        Sanctum::actingAs($this->createUser('admin', 'admin@example.test'));
        $this->getJson('/api/subjects')->assertStatus(403);
        $this->postJson('/api/subjects', [
            'code' => 'PHYS101',
            'description' => 'Physics',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'term' => '1st',
        ])->assertStatus(403);
        $this->putJson("/api/subjects/{$subject->id}", [
            'code' => 'MATH101',
            'description' => 'Updated',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'term' => '1st',
        ])->assertStatus(403);
        $this->deleteJson("/api/subjects/{$subject->id}")->assertStatus(403);
        $this->postJson('/api/subjects/bulk-delete', ['ids' => [$subject->id]])->assertStatus(403);
        $this->postJson('/api/subjects/import', [])->assertStatus(403);
    }

    public function test_index_filters_by_search_strand_grade_level_and_term(): void
    {
        $stem = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $abm = Strand::create(['code' => 'ABM', 'description' => 'ABM']);

        $calc = Subject::create([
            'code' => 'CALC11',
            'description' => 'Pre-Calculus',
            'strand_id' => $stem->id,
            'grade_level' => '11',
            'term' => '1st',
        ]);
        Subject::create([
            'code' => 'ACCT12',
            'description' => 'Fundamentals of Accountancy',
            'strand_id' => $abm->id,
            'grade_level' => '12',
            'term' => '2nd',
        ]);

        Sanctum::actingAs($this->createUser('staff', 'staff@example.test'));

        $this->getJson('/api/subjects')
            ->assertStatus(200)
            ->assertJsonPath('total', 2);

        $this->getJson("/api/subjects?search=Calc&strand_id={$stem->id}&grade_level=11&term=1st")
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $calc->id)
            ->assertJsonPath('data.0.strand.code', 'STEM');

        $this->getJson('/api/subjects?grade_level=12&term=2nd')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.code', 'ACCT12');
    }

    public function test_head_or_staff_can_create_update_delete_and_bulk_delete_subjects(): void
    {
        $head = $this->createUser('head', 'head@example.test');
        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM']);

        Sanctum::actingAs($head);

        // Validation errors
        $this->postJson('/api/subjects', [
            'code' => '',
            'description' => '',
            'strand_id' => 'invalid-uuid',
            'grade_level' => '10',
            'term' => '4th',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['code', 'description', 'strand_id', 'grade_level', 'term']);

        // Valid create
        $createRes = $this->postJson('/api/subjects', [
            'code' => 'BIO11',
            'description' => 'General Biology 1',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'term' => '1st',
        ])
            ->assertStatus(201)
            ->assertJsonPath('subject.code', 'BIO11');

        $subjectId = $createRes->json('subject.id');

        // Update missing -> 404
        $this->putJson('/api/subjects/00000000-0000-0000-0000-000000000000', [
            'code' => 'BIO11',
            'description' => 'Missing',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'term' => '1st',
        ])->assertStatus(404);

        // Update existing
        $this->putJson("/api/subjects/{$subjectId}", [
            'code' => 'BIO12',
            'description' => 'General Biology 2',
            'strand_id' => $strand->id,
            'grade_level' => '12',
            'term' => '2nd',
        ])
            ->assertStatus(200)
            ->assertJsonPath('subject.code', 'BIO12');

        // Delete missing -> 404
        $this->deleteJson('/api/subjects/00000000-0000-0000-0000-000000000000')
            ->assertStatus(404);

        // Single delete
        $this->deleteJson("/api/subjects/{$subjectId}")
            ->assertStatus(200);
        $this->assertSoftDeleted('subjects', ['id' => $subjectId]);

        // Bulk delete
        $s1 = Subject::create([
            'code' => 'CHEM11',
            'description' => 'General Chemistry 1',
            'strand_id' => $strand->id,
            'grade_level' => '11',
            'term' => '1st',
        ]);
        $s2 = Subject::create([
            'code' => 'CHEM12',
            'description' => 'General Chemistry 2',
            'strand_id' => $strand->id,
            'grade_level' => '12',
            'term' => '2nd',
        ]);

        $this->postJson('/api/subjects/bulk-delete', ['ids' => [$s1->id, $s2->id]])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully deleted 2 subjects.');

        $this->assertSoftDeleted('subjects', ['id' => $s1->id]);
        $this->assertSoftDeleted('subjects', ['id' => $s2->id]);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $head->id,
            'action' => 'bulk_delete',
            'description' => 'Bulk deleted 2 subject(s)',
        ]);
    }

    public function test_import_csv_validates_headers_rolls_back_on_error_and_imports_valid_rows(): void
    {
        $staff = $this->createUser('staff', 'staff@example.test');
        $stem = Strand::create(['code' => 'STEM', 'description' => 'STEM']);
        $abm = Strand::create(['code' => 'ABM', 'description' => 'ABM']);

        Sanctum::actingAs($staff);

        // Missing required columns -> 422
        $badHeaderCsv = "code,description\nENG11,Oral Communication";
        $this->post('/api/subjects/import', [
            'file' => UploadedFile::fake()->createWithContent('bad.csv', $badHeaderCsv),
        ], ['Accept' => 'application/json'])->assertStatus(422);

        // Invalid strand_code on row 3 rolls back row 2 atomically
        $rollbackCsv = implode("\n", [
            'code,description,grade_level,term,strand_code',
            'ENG11,Oral Communication,11,1st,STEM',
            'BAD11,Broken Subject,11,1st,NONEXISTENT',
        ]);
        $this->post('/api/subjects/import', [
            'file' => UploadedFile::fake()->createWithContent('rollback.csv', $rollbackCsv),
        ], ['Accept' => 'application/json'])->assertStatus(422);

        $this->assertDatabaseMissing('subjects', ['code' => 'ENG11']);

        // Valid CSV imports all rows and logs activity
        $validCsv = implode("\n", [
            'code,description,grade_level,term,strand_code',
            'ENG11,Oral Communication,11,1st,STEM',
            'BUS12,Business Ethics,12,2nd,ABM',
        ]);
        $this->post('/api/subjects/import', [
            'file' => UploadedFile::fake()->createWithContent('subjects.csv', $validCsv),
        ], ['Accept' => 'application/json'])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Success! 2 subject(s) imported without errors.');

        $this->assertDatabaseHas('subjects', ['code' => 'ENG11', 'strand_id' => $stem->id]);
        $this->assertDatabaseHas('subjects', ['code' => 'BUS12', 'strand_id' => $abm->id]);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $staff->id,
            'action' => 'import_csv',
            'description' => 'Imported 2 subject(s) via CSV',
        ]);
    }
}
