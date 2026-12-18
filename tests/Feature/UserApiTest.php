<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Mail\UserCredentials;
use App\Mail\UserUpdated;
use App\Mail\VerifyEmail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UserApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        CheckMaintenanceMode::syncCache(false);
    }

    private function createUser(array $overrides = []): User
    {
        $suffix = (string) rand(1000, 9999);

        return User::create(array_merge([
            'first_name' => 'Juan',
            'last_name' => 'Dela Cruz',
            'middle_name' => 'Santos',
            'suffix' => null,
            'email' => "user{$suffix}@example.test",
            'password' => Hash::make('Password!123'),
            'role' => 'staff',
            'status' => 'active',
            'contact_number' => '09171234567',
            'birthday' => '1998-05-15',
            'gender' => 'Male',
            'email_verified_at' => now(),
        ], $overrides));
    }

    private function validUserPayload(array $overrides = []): array
    {
        return array_merge([
            'first_name' => 'Maria',
            'last_name' => 'Reyes',
            'middle_name' => 'Clara',
            'suffix' => null,
            'email' => 'maria.reyes@example.test',
            'password' => 'StrongPass!123',
            'role' => 'staff',
            'status' => 'active',
            'contact_number' => '09179876543',
            'birthday' => '1999-08-20',
            'gender' => 'Female',
        ], $overrides);
    }

    public function test_unauthenticated_and_staff_users_are_blocked_from_user_management(): void
    {
        $target = $this->createUser(['email' => 'target@example.test']);

        // Unauthenticated -> 401
        $this->getJson('/api/users')->assertStatus(401);
        $this->postJson('/api/users', [])->assertStatus(401);
        $this->putJson("/api/users/{$target->id}", [])->assertStatus(401);
        $this->deleteJson("/api/users/{$target->id}")->assertStatus(401);
        $this->postJson('/api/users/bulk-delete', ['ids' => [$target->id]])->assertStatus(401);
        $this->postJson('/api/users/import', [])->assertStatus(401);

        // Staff -> 403
        Sanctum::actingAs($this->createUser(['email' => 'staff@example.test', 'role' => 'staff']));
        $this->getJson('/api/users')->assertStatus(403);
        $this->postJson('/api/users', $this->validUserPayload())->assertStatus(403);
        $this->putJson("/api/users/{$target->id}", $this->validUserPayload())->assertStatus(403);
        $this->deleteJson("/api/users/{$target->id}")->assertStatus(403);
        $this->postJson('/api/users/bulk-delete', ['ids' => [$target->id]])->assertStatus(403);
        $this->postJson('/api/users/import', [])->assertStatus(403);
    }

    public function test_index_scopes_visibility_by_role_and_supports_full_name_search(): void
    {
        $admin = $this->createUser([
            'first_name' => 'System',
            'last_name' => 'Admin',
            'email' => 'admin@example.test',
            'role' => 'admin',
        ]);
        $head = $this->createUser([
            'first_name' => 'Registrar',
            'last_name' => 'Head',
            'email' => 'head@example.test',
            'role' => 'head',
        ]);
        $staff = $this->createUser([
            'first_name' => 'Pedro',
            'middle_name' => 'Gomez',
            'last_name' => 'Penduko',
            'email' => 'pedro@example.test',
            'role' => 'staff',
        ]);

        // Admin sees all 3 accounts
        Sanctum::actingAs($admin);
        $this->getJson('/api/users')
            ->assertStatus(200)
            ->assertJsonPath('total', 3);

        // Search by middle initial format ("Pedro G. Penduko")
        $this->getJson('/api/users?search='.urlencode('Pedro G. Penduko'))
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $staff->id);

        // Head sees only head & staff (admin excluded)
        Sanctum::actingAs($head);
        $headResponse = $this->getJson('/api/users')->assertStatus(200);
        $headResponse->assertJsonPath('total', 2);
        $roles = array_column($headResponse->json('data'), 'role');
        $this->assertNotContains('admin', $roles);
    }

    public function test_store_enforces_role_hierarchy_validates_creates_user_and_queues_credentials_mail(): void
    {
        Mail::fake();

        $head = $this->createUser(['email' => 'head@example.test', 'role' => 'head']);
        $admin = $this->createUser(['email' => 'admin@example.test', 'role' => 'admin']);

        // Head cannot create admin or head accounts
        Sanctum::actingAs($head);
        $this->postJson('/api/users', $this->validUserPayload([
            'email' => 'new.admin@example.test',
            'role' => 'admin',
        ]))->assertStatus(403);

        $this->postJson('/api/users', $this->validUserPayload([
            'email' => 'new.head@example.test',
            'role' => 'head',
        ]))->assertStatus(403);

        // Head CAN create staff account
        $this->postJson('/api/users', $this->validUserPayload([
            'email' => 'new.staff@example.test',
            'role' => 'staff',
        ]))->assertStatus(201);

        // Admin validation errors
        Sanctum::actingAs($admin);
        $this->postJson('/api/users', $this->validUserPayload([
            'email' => 'new.staff@example.test',
            'password' => 'weak',
            'contact_number' => '123',
        ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email', 'password', 'contact_number']);

        // Admin creates head account
        $this->postJson('/api/users', $this->validUserPayload([
            'email' => 'created.head@example.test',
            'role' => 'head',
        ]))
            ->assertStatus(201)
            ->assertJsonPath('message', 'User account successfully created!');

        $created = User::where('email', 'created.head@example.test')->firstOrFail();
        $this->assertTrue(Hash::check('StrongPass!123', $created->password));

        Mail::assertQueued(UserCredentials::class, function (UserCredentials $mail) {
            return $mail->hasTo('created.head@example.test')
                && ! empty($mail->verificationUrl)
                && str_contains((string) $mail->setupPasswordUrl, '/password-reset/');
        });
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'create',
        ]);
    }

    public function test_update_enforces_rbac_self_protection_token_revocation_and_email_reverification(): void
    {
        Mail::fake();

        $admin = $this->createUser(['email' => 'admin@example.test', 'role' => 'admin']);
        $head = $this->createUser(['email' => 'head@example.test', 'role' => 'head']);
        $staff = $this->createUser([
            'first_name' => 'Ana',
            'last_name' => 'Santos',
            'email' => 'ana@example.test',
            'role' => 'staff',
            'birthday' => '1997-04-10',
            'gender' => 'Female',
        ]);

        // Head cannot edit admin/head or promote staff to head
        Sanctum::actingAs($head);
        $this->putJson("/api/users/{$admin->id}", $this->validUserPayload([
            'email' => 'admin@example.test',
            'role' => 'admin',
        ]))->assertStatus(403);

        $this->putJson("/api/users/{$staff->id}", $this->validUserPayload([
            'email' => 'ana@example.test',
            'role' => 'head',
        ]))->assertStatus(403);

        // Admin: 404 on unknown user
        Sanctum::actingAs($admin);
        $this->putJson('/api/users/00000000-0000-0000-0000-000000000000', $this->validUserPayload())
            ->assertStatus(404);

        // Admin cannot change own role or deactivate self
        $this->putJson("/api/users/{$admin->id}", [
            'first_name' => $admin->first_name,
            'last_name' => $admin->last_name,
            'email' => $admin->email,
            'role' => 'staff',
            'status' => 'active',
            'contact_number' => $admin->contact_number,
            'birthday' => '1998-05-15',
            'gender' => $admin->gender,
        ])->assertStatus(403);

        $this->putJson("/api/users/{$admin->id}", [
            'first_name' => $admin->first_name,
            'last_name' => $admin->last_name,
            'email' => $admin->email,
            'role' => 'admin',
            'status' => 'inactive',
            'contact_number' => $admin->contact_number,
            'birthday' => '1998-05-15',
            'gender' => $admin->gender,
        ])->assertStatus(403);

        // No-change update returns clean message and queues no mail
        $this->putJson("/api/users/{$staff->id}", [
            'first_name' => $staff->first_name,
            'last_name' => $staff->last_name,
            'middle_name' => $staff->middle_name,
            'suffix' => $staff->suffix,
            'email' => $staff->email,
            'role' => $staff->role,
            'status' => $staff->status,
            'contact_number' => $staff->contact_number,
            'birthday' => '1997-04-10',
            'gender' => $staff->gender,
        ])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Saved successfully (No changes were made).');

        Mail::assertNothingQueued();

        // Changing email revokes tokens, clears email_verified_at, and queues UserUpdated + VerifyEmail
        $staff->createToken('active_session');
        $this->assertSame(1, $staff->tokens()->count());

        $this->putJson("/api/users/{$staff->id}", [
            'first_name' => 'Ana',
            'last_name' => 'Santos',
            'middle_name' => $staff->middle_name,
            'suffix' => $staff->suffix,
            'email' => 'ana.new@example.test',
            'role' => 'staff',
            'status' => 'active',
            'contact_number' => '09171234567',
            'birthday' => '1997-04-10',
            'gender' => 'Female',
        ])
            ->assertStatus(200)
            ->assertJsonPath('message', 'User updated! Notification & new email verification link sent.');

        $staff->refresh();
        $this->assertNull($staff->email_verified_at);
        $this->assertSame(0, $staff->tokens()->count());
        Mail::assertQueued(UserUpdated::class, fn (UserUpdated $mail) => $mail->hasTo('ana.new@example.test'));
        Mail::assertQueued(VerifyEmail::class, fn (VerifyEmail $mail) => $mail->hasTo('ana.new@example.test'));
    }

    public function test_destroy_and_bulk_delete_enforce_permissions_protect_self_and_revoke_tokens(): void
    {
        $admin = $this->createUser(['email' => 'admin@example.test', 'role' => 'admin']);
        $head = $this->createUser(['email' => 'head@example.test', 'role' => 'head']);
        $staffA = $this->createUser(['email' => 'staff.a@example.test', 'role' => 'staff']);
        $staffB = $this->createUser(['email' => 'staff.b@example.test', 'role' => 'staff']);
        $staffC = $this->createUser(['email' => 'staff.c@example.test', 'role' => 'staff']);

        $staffA->createToken('token_a');
        $staffB->createToken('token_b');

        // Head cannot delete self or admin
        Sanctum::actingAs($head);
        $this->deleteJson("/api/users/{$head->id}")->assertStatus(403);
        $this->deleteJson("/api/users/{$admin->id}")->assertStatus(403);

        // Head bulk-deleting only admin + self deletes 0 -> 403
        $this->postJson('/api/users/bulk-delete', ['ids' => [$admin->id, $head->id]])
            ->assertStatus(403);

        // Head can single-delete staffA (soft delete + token revocation)
        $this->deleteJson("/api/users/{$staffA->id}")
            ->assertStatus(200);
        $this->assertSoftDeleted('users', ['id' => $staffA->id]);
        $this->assertSame(0, $staffA->tokens()->count());

        // Admin deleting missing user -> 404
        Sanctum::actingAs($admin);
        $this->deleteJson('/api/users/00000000-0000-0000-0000-000000000000')
            ->assertStatus(404);

        // Admin bulk-deletes staffB + staffC (with own ID included; own ID must survive)
        $this->postJson('/api/users/bulk-delete', ['ids' => [$admin->id, $staffB->id, $staffC->id]])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully deleted 2 selected user(s).');

        $this->assertNotSoftDeleted('users', ['id' => $admin->id]);
        $this->assertSoftDeleted('users', ['id' => $staffB->id]);
        $this->assertSoftDeleted('users', ['id' => $staffC->id]);
        $this->assertSame(0, $staffB->tokens()->count());
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'bulk_delete',
        ]);
    }

    public function test_import_users_is_admin_only_validates_csv_and_imports_atomically(): void
    {
        Mail::fake();

        $head = $this->createUser(['email' => 'head@example.test', 'role' => 'head']);
        $admin = $this->createUser(['email' => 'admin@example.test', 'role' => 'admin']);

        $validCsv = implode("\n", [
            'first_name,last_name,middle_name,suffix,email,role,status,contact_number,birthday,gender',
            'Carlo,Mendoza,Cruz,,carlo.mendoza@example.test,staff,active,09171112222,1998-01-15,Male',
            'Liza,Torres,,,liza.torres@example.test,head,inactive,09173334444,1996-07-22,Female',
        ]);

        // Head is blocked from importing
        Sanctum::actingAs($head);
        $this->post('/api/users/import', [
            'file' => UploadedFile::fake()->createWithContent('users.csv', $validCsv),
        ], ['Accept' => 'application/json'])->assertStatus(403);

        // Admin: missing required columns -> 422
        Sanctum::actingAs($admin);
        $badHeaderCsv = "first_name,email\nTest,test@example.test";
        $this->post('/api/users/import', [
            'file' => UploadedFile::fake()->createWithContent('bad.csv', $badHeaderCsv),
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'missing_columns']);

        // Admin: duplicate email inside CSV rolls back entire transaction
        $dupCsv = implode("\n", [
            'first_name,last_name,middle_name,suffix,email,role,status,contact_number,birthday,gender',
            'First,Row,,,dup@example.test,staff,active,09171112222,1998-01-15,Male',
            'Second,Row,,,dup@example.test,staff,active,09173334444,1998-01-16,Female',
        ]);
        $this->post('/api/users/import', [
            'file' => UploadedFile::fake()->createWithContent('dup.csv', $dupCsv),
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['file']);
        $this->assertDatabaseMissing('users', ['email' => 'dup@example.test']);

        // Admin: valid CSV imports both records and queues credentials emails
        $this->post('/api/users/import', [
            'file' => UploadedFile::fake()->createWithContent('users.csv', $validCsv),
        ], ['Accept' => 'application/json'])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully imported 2 valid user records.');

        $this->assertDatabaseHas('users', ['email' => 'carlo.mendoza@example.test', 'role' => 'staff']);
        $this->assertDatabaseHas('users', ['email' => 'liza.torres@example.test', 'role' => 'head', 'status' => 'inactive']);
        Mail::assertQueued(UserCredentials::class, 2);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'import_csv',
        ]);
    }
}
