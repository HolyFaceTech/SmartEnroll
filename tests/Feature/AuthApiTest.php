<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Mail\ResetPassword;
use App\Mail\VerifyEmail;
use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\URL;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        CheckMaintenanceMode::syncCache(false);
        config()->set('services.recaptcha.secret', 'test-recaptcha-secret');
        config()->set('app.frontend_url', 'http://localhost:8000');
    }

    private function createUser(array $overrides = []): User
    {
        return User::create(array_merge([
            'first_name' => 'Juan',
            'last_name' => 'Dela Cruz',
            'email' => 'user@example.test',
            'password' => Hash::make('Password!123'),
            'role' => 'staff',
            'status' => 'active',
            'email_verified_at' => now(),
        ], $overrides));
    }

    private function fakeRecaptcha(bool $success = true): void
    {
        Http::fake([
            'https://www.google.com/recaptcha/api/siteverify' => Http::response(['success' => $success], 200),
        ]);
    }

    public function test_login_validates_required_fields(): void
    {
        $this->postJson('/api/login', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email', 'password', 'recaptcha_token']);
    }

    public function test_login_rejects_failed_or_unconfigured_recaptcha(): void
    {
        $this->createUser(['email' => 'admin@example.test', 'role' => 'admin']);
        $this->fakeRecaptcha(false);

        $this->postJson('/api/login', [
            'email' => 'admin@example.test',
            'password' => 'Password!123',
            'recaptcha_token' => 'bad-token',
        ])
            ->assertStatus(403)
            ->assertJsonPath('message', 'ReCAPTCHA verification failed. Please try again.');

        config()->set('services.recaptcha.secret', '');

        $this->postJson('/api/login', [
            'email' => 'admin@example.test',
            'password' => 'Password!123',
            'recaptcha_token' => 'any-token',
        ])
            ->assertStatus(403)
            ->assertJsonPath('message', 'ReCAPTCHA verification failed. Please try again.');
    }

    public function test_login_rejects_invalid_credentials(): void
    {
        $this->createUser(['email' => 'admin@example.test', 'role' => 'admin']);
        $this->fakeRecaptcha(true);

        $this->postJson('/api/login', [
            'email' => 'admin@example.test',
            'password' => 'WrongPass!999',
            'recaptcha_token' => 'valid-token',
        ])
            ->assertStatus(401)
            ->assertJsonPath('message', 'Invalid credentials. Please try again.');

        $this->postJson('/api/login', [
            'email' => 'ghost@example.test',
            'password' => 'Password!123',
            'recaptcha_token' => 'valid-token',
        ])
            ->assertStatus(401)
            ->assertJsonPath('message', 'Invalid credentials. Please try again.');
    }

    public function test_login_rejects_unauthorized_role_unverified_and_inactive_accounts(): void
    {
        $this->createUser(['email' => 'guest-role@example.test', 'role' => 'student']);
        $this->createUser(['email' => 'unverified@example.test', 'email_verified_at' => null]);
        $this->createUser(['email' => 'inactive@example.test', 'status' => 'inactive']);
        $this->fakeRecaptcha(true);

        $this->postJson('/api/login', [
            'email' => 'guest-role@example.test',
            'password' => 'Password!123',
            'recaptcha_token' => 'valid-token',
        ])
            ->assertStatus(403)
            ->assertJsonPath('message', 'Unauthorized access.');

        $this->postJson('/api/login', [
            'email' => 'unverified@example.test',
            'password' => 'Password!123',
            'recaptcha_token' => 'valid-token',
        ])
            ->assertStatus(403)
            ->assertJsonPath('needs_verification', true);

        $this->postJson('/api/login', [
            'email' => 'inactive@example.test',
            'password' => 'Password!123',
            'recaptcha_token' => 'valid-token',
        ])
            ->assertStatus(403)
            ->assertJsonPath('message', 'Your account is currently inactive. Please contact the administrator.');
    }

    public function test_login_blocks_non_admin_during_maintenance_but_allows_admin(): void
    {
        $this->createUser(['email' => 'admin@example.test', 'role' => 'admin']);
        $this->createUser(['email' => 'head@example.test', 'role' => 'head']);
        $this->createUser(['email' => 'staff@example.test', 'role' => 'staff']);
        $this->fakeRecaptcha(true);

        CheckMaintenanceMode::syncCache(true, now());

        $this->postJson('/api/login', [
            'email' => 'head@example.test',
            'password' => 'Password!123',
            'recaptcha_token' => 'valid-token',
        ])
            ->assertStatus(503)
            ->assertJsonPath('maintenance', true);

        $this->postJson('/api/login', [
            'email' => 'staff@example.test',
            'password' => 'Password!123',
            'recaptcha_token' => 'valid-token',
        ])
            ->assertStatus(503)
            ->assertJsonPath('maintenance', true);

        $this->postJson('/api/login', [
            'email' => 'admin@example.test',
            'password' => 'Password!123',
            'recaptcha_token' => 'valid-token',
        ])
            ->assertStatus(200)
            ->assertJsonPath('role', 'admin')
            ->assertJsonStructure(['access_token', 'token_type', 'user']);
    }

    public function test_login_succeeds_issues_token_updates_login_at_and_logs_activity(): void
    {
        $user = $this->createUser(['email' => 'staff@example.test', 'role' => 'staff']);
        $this->fakeRecaptcha(true);

        $response = $this->postJson('/api/login', [
            'email' => 'staff@example.test',
            'password' => 'Password!123',
            'recaptcha_token' => 'valid-token',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('message', 'Login successful!')
            ->assertJsonPath('role', 'staff')
            ->assertJsonPath('token_type', 'Bearer')
            ->assertJsonPath('user.id', $user->id);

        $this->assertNotEmpty($response->json('access_token'));
        $this->assertNotNull($user->fresh()->login_at);
        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $user->id,
            'action' => 'login',
        ]);
    }

    public function test_me_returns_authenticated_user_and_rejects_guests(): void
    {
        $this->getJson('/api/user')->assertStatus(401);

        $user = $this->createUser(['email' => 'head@example.test', 'role' => 'head']);
        Sanctum::actingAs($user);

        $this->getJson('/api/user')
            ->assertStatus(200)
            ->assertJsonPath('id', $user->id)
            ->assertJsonPath('email', 'head@example.test')
            ->assertJsonMissing(['password']);
    }

    public function test_logout_revokes_current_token_and_logs_activity(): void
    {
        $user = $this->createUser(['email' => 'staff@example.test', 'role' => 'staff']);
        $token = $user->createToken('auth_token')->plainTextToken;

        $this->assertDatabaseCount('personal_access_tokens', 1);

        $this->withToken($token)
            ->postJson('/api/logout')
            ->assertStatus(200)
            ->assertJsonPath('message', 'Logged out successfully');

        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $user->id,
            'action' => 'logout',
        ]);

        // Clear cached guard state and verify revoked token can no longer access portal routes
        app('auth')->forgetGuards();

        $this->withToken($token)
            ->getJson('/api/user')
            ->assertStatus(401);
    }

    public function test_forgot_password_handles_recaptcha_unknown_email_mail_queue_and_cooldown(): void
    {
        Mail::fake();
        $user = $this->createUser(['email' => 'reset@example.test', 'role' => 'staff']);

        Http::fake([
            'https://www.google.com/recaptcha/api/siteverify' => Http::sequence()
                ->push(['success' => false], 200)
                ->push(['success' => true], 200)
                ->push(['success' => true], 200)
                ->push(['success' => true], 200),
        ]);

        // Failed reCAPTCHA
        $this->postJson('/api/forgot-password', [
            'email' => 'reset@example.test',
            'recaptcha_token' => 'bad-token',
        ])->assertStatus(403);

        // Unknown email
        $this->postJson('/api/forgot-password', [
            'email' => 'nonexistent@example.test',
            'recaptcha_token' => 'valid-token',
        ])->assertStatus(400);

        // Valid request queues ResetPassword mail and writes activity log
        $this->postJson('/api/forgot-password', [
            'email' => 'reset@example.test',
            'recaptcha_token' => 'valid-token',
        ])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Password reset link sent!');

        Mail::assertQueued(ResetPassword::class, function (ResetPassword $mail) use ($user) {
            return $mail->hasTo($user->email);
        });

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $user->id,
            'action' => 'forgot_password',
        ]);

        // Immediate repeat hits Laravel password broker cooldown (429 + Retry-After)
        $this->postJson('/api/forgot-password', [
            'email' => 'reset@example.test',
            'recaptcha_token' => 'valid-token',
        ])
            ->assertStatus(429)
            ->assertHeader('Retry-After')
            ->assertJsonStructure(['message', 'retry_after']);
    }

    public function test_reset_password_validates_updates_password_revokes_old_tokens_and_auto_logins(): void
    {
        $user = $this->createUser(['email' => 'active@example.test', 'role' => 'staff']);
        $user->createToken('old_session_1');
        $user->createToken('old_session_2');
        $this->assertSame(2, $user->tokens()->count());

        // Weak password fails validation
        $this->postJson('/api/reset-password', [
            'token' => 'dummy-token',
            'email' => 'active@example.test',
            'password' => 'weak',
            'password_confirmation' => 'weak',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['password']);

        // Invalid token returns 400
        $this->postJson('/api/reset-password', [
            'token' => 'invalid-token',
            'email' => 'active@example.test',
            'password' => 'NewPass!2026',
            'password_confirmation' => 'NewPass!2026',
        ])->assertStatus(400);

        // Valid token resets password, wipes old tokens, and issues a single fresh token
        $resetToken = Password::broker()->createToken($user);

        $response = $this->postJson('/api/reset-password', [
            'token' => $resetToken,
            'email' => 'active@example.test',
            'password' => 'NewPass!2026',
            'password_confirmation' => 'NewPass!2026',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('message', 'Password reset success')
            ->assertJsonPath('verified', true)
            ->assertJsonPath('is_active', true)
            ->assertJsonPath('maintenance', false);

        $this->assertNotEmpty($response->json('token'));

        $user->refresh();
        $this->assertTrue(Hash::check('NewPass!2026', $user->password));
        $this->assertNotNull($user->login_at);
        $this->assertSame(1, $user->tokens()->count());
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $user->id,
            'action' => 'reset_password',
        ]);
    }

    public function test_reset_password_revokes_tokens_without_auto_login_when_ineligible(): void
    {
        // Case 1: Inactive user
        $inactive = $this->createUser([
            'email' => 'inactive-reset@example.test',
            'status' => 'inactive',
        ]);
        $inactive->createToken('stale_token');

        $inactiveToken = Password::broker()->createToken($inactive);

        $this->postJson('/api/reset-password', [
            'token' => $inactiveToken,
            'email' => 'inactive-reset@example.test',
            'password' => 'NewPass!2026',
            'password_confirmation' => 'NewPass!2026',
        ])
            ->assertStatus(200)
            ->assertJsonPath('is_active', false)
            ->assertJsonPath('token', null);

        $this->assertSame(0, $inactive->tokens()->count());

        // Case 2: Unverified user
        $unverified = $this->createUser([
            'email' => 'unverified-reset@example.test',
            'email_verified_at' => null,
        ]);
        $unverifiedToken = Password::broker()->createToken($unverified);

        $this->postJson('/api/reset-password', [
            'token' => $unverifiedToken,
            'email' => 'unverified-reset@example.test',
            'password' => 'NewPass!2026',
            'password_confirmation' => 'NewPass!2026',
        ])
            ->assertStatus(200)
            ->assertJsonPath('verified', false)
            ->assertJsonPath('token', null);

        // Case 3: Active staff during maintenance mode
        CheckMaintenanceMode::syncCache(true, now());
        $staff = $this->createUser([
            'email' => 'maint-reset@example.test',
            'role' => 'staff',
        ]);
        $staff->createToken('old_staff_token');
        $staffToken = Password::broker()->createToken($staff);

        $this->postJson('/api/reset-password', [
            'token' => $staffToken,
            'email' => 'maint-reset@example.test',
            'password' => 'NewPass!2026',
            'password_confirmation' => 'NewPass!2026',
        ])
            ->assertStatus(200)
            ->assertJsonPath('maintenance', true)
            ->assertJsonPath('token', null);

        $this->assertSame(0, $staff->tokens()->count());
    }

    public function test_resend_verification_prevents_enumeration_skips_verified_and_queues_for_unverified(): void
    {
        Mail::fake();

        $verified = $this->createUser(['email' => 'verified@example.test']);
        $unverified = $this->createUser([
            'email' => 'pending@example.test',
            'email_verified_at' => null,
        ]);

        // Non-existent email still returns 200 without queuing mail
        $this->postJson('/api/email/resend', ['email' => 'unknown@example.test'])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Verification link sent.');
        Mail::assertNothingQueued();

        // Already verified user returns 200 without queuing mail
        $this->postJson('/api/email/resend', ['email' => $verified->email])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Email is already verified.');
        Mail::assertNothingQueued();

        // Unverified user queues VerifyEmail and writes activity log
        $this->postJson('/api/email/resend', ['email' => $unverified->email])
            ->assertStatus(200)
            ->assertJsonPath('message', 'Verification link sent to your email!');

        Mail::assertQueued(VerifyEmail::class, function (VerifyEmail $mail) use ($unverified) {
            return $mail->hasTo($unverified->email);
        });

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $unverified->id,
            'action' => 'resend_verification',
        ]);
    }

    public function test_email_verification_link_handles_invalid_expired_already_verified_and_valid_cases(): void
    {
        Event::fake([Verified::class]);

        $activeUnverified = $this->createUser([
            'email' => 'verify-active@example.test',
            'status' => 'active',
            'email_verified_at' => null,
        ]);

        $inactiveUnverified = $this->createUser([
            'email' => 'verify-inactive@example.test',
            'status' => 'inactive',
            'email_verified_at' => null,
        ]);

        // Unsigned / tampered URL
        $this->get('/api/email/verify/'.$activeUnverified->id.'/'.sha1($activeUnverified->email))
            ->assertRedirect('http://localhost:8000/login?status=invalid');

        // Expired signed URL
        $expiredUrl = URL::temporarySignedRoute(
            'verification.verify.api',
            now()->subMinutes(5),
            ['id' => $activeUnverified->id, 'hash' => sha1($activeUnverified->email)]
        );
        $this->get($expiredUrl)
            ->assertRedirect('http://localhost:8000/login?status=invalid');

        // Valid signature but wrong hash
        $wrongHashUrl = URL::temporarySignedRoute(
            'verification.verify.api',
            now()->addMinutes(30),
            ['id' => $activeUnverified->id, 'hash' => sha1('other@example.test')]
        );
        $this->get($wrongHashUrl)
            ->assertRedirect('http://localhost:8000/login?status=invalid');

        // Valid signature for active unverified user
        $validActiveUrl = URL::temporarySignedRoute(
            'verification.verify.api',
            now()->addMinutes(30),
            ['id' => $activeUnverified->id, 'hash' => sha1($activeUnverified->email)]
        );
        $this->get($validActiveUrl)
            ->assertRedirect('http://localhost:8000/login?status=verified');

        $this->assertTrue($activeUnverified->fresh()->hasVerifiedEmail());
        Event::assertDispatched(Verified::class, fn (Verified $event) => $event->user->id === $activeUnverified->id);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $activeUnverified->id,
            'action' => 'verify_email',
        ]);

        // Reusing the link after already verified
        $this->get($validActiveUrl)
            ->assertRedirect('http://localhost:8000/login?status=already_verified');

        // Valid signature for inactive unverified user
        $validInactiveUrl = URL::temporarySignedRoute(
            'verification.verify.api',
            now()->addMinutes(30),
            ['id' => $inactiveUnverified->id, 'hash' => sha1($inactiveUnverified->email)]
        );
        $this->get($validInactiveUrl)
            ->assertRedirect('http://localhost:8000/login?status=verified_inactive');

        $this->assertTrue($inactiveUnverified->fresh()->hasVerifiedEmail());
    }
}
