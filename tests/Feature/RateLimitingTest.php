<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\EnrollmentSetting;
use App\Models\Maintenance;
use App\Models\Strand;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\URL;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RateLimitingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        CheckMaintenanceMode::syncCache(false);
        config()->set('services.recaptcha.secret', 'test-recaptcha-secret');
        config()->set('app.trusted_proxies', null);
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

    public function test_login_throttle_is_scoped_by_email_and_ip_to_prevent_remote_lockout(): void
    {
        $this->createUser('admin', 'admin@example.test');
        $this->createUser('staff', 'staff@example.test');

        Http::fake([
            'https://www.google.com/recaptcha/api/siteverify' => Http::response(['success' => true], 200),
        ]);

        // Attacker fails 5 times from external IP against admin@example.test
        for ($i = 0; $i < 5; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
                ->postJson('/api/login', [
                    'email' => 'admin@example.test',
                    'password' => 'WrongPass!999',
                    'recaptcha_token' => 'valid-token',
                ])
                ->assertStatus(401);
        }

        // 6th attempt from attacker IP is throttled with 429 + Retry-After
        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
            ->postJson('/api/login', [
                'email' => 'admin@example.test',
                'password' => 'WrongPass!999',
                'recaptcha_token' => 'valid-token',
            ])
            ->assertStatus(429)
            ->assertHeader('Retry-After')
            ->assertJsonStructure(['message', 'retry_after']);

        // Real admin logging in from the school network IP is NOT locked out
        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.5'])
            ->postJson('/api/login', [
                'email' => 'admin@example.test',
                'password' => 'Password!123',
                'recaptcha_token' => 'valid-token',
            ])
            ->assertStatus(200)
            ->assertJsonPath('role', 'admin');

        // Another user sharing the same IP is also NOT locked out
        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
            ->postJson('/api/login', [
                'email' => 'staff@example.test',
                'password' => 'Password!123',
                'recaptcha_token' => 'valid-token',
            ])
            ->assertStatus(200)
            ->assertJsonPath('role', 'staff');
    }

    public function test_portal_limits_are_isolated_per_user_on_shared_school_ip(): void
    {
        Maintenance::create(['is_enabled' => false]);

        $adminA = $this->createUser('admin', 'admin.a@example.test');
        $adminB = $this->createUser('admin', 'admin.b@example.test');
        $schoolIp = '198.51.100.5';

        // Admin A exhausts portal-critical (5/min) on PUT /api/maintenance
        Sanctum::actingAs($adminA);
        for ($i = 0; $i < 5; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
                ->putJson('/api/maintenance', ['is_enabled' => false])
                ->assertStatus(409);
        }

        // Admin A's 6th request is throttled
        $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
            ->putJson('/api/maintenance', ['is_enabled' => false])
            ->assertStatus(429)
            ->assertHeader('Retry-After')
            ->assertJsonStructure(['message', 'retry_after']);

        // Admin B on the exact same school IP still has their own quota
        Sanctum::actingAs($adminB);
        $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
            ->putJson('/api/maintenance', ['is_enabled' => false])
            ->assertStatus(409);
    }

    public function test_public_verify_request_throttles_per_lrn_without_blocking_other_students_on_shared_ip(): void
    {
        $schoolIp = '198.51.100.5';

        // 5 attempts against LRN #1 hit the per-LRN ceiling (5 per 5 min)
        for ($i = 0; $i < 5; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
                ->postJson('/api/public/verify-request', [
                    'lrn' => '100000000001',
                    'date_of_birth' => '2009-05-10',
                ])
                ->assertStatus(404);
        }

        // 6th attempt for LRN #1 returns 429
        $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
            ->postJson('/api/public/verify-request', [
                'lrn' => '100000000001',
                'date_of_birth' => '2009-05-10',
            ])
            ->assertStatus(429)
            ->assertHeader('Retry-After')
            ->assertJsonStructure(['message', 'retry_after']);

        // Different student (LRN #2) on the exact same school IP is NOT blocked
        $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
            ->postJson('/api/public/verify-request', [
                'lrn' => '100000000002',
                'date_of_birth' => '2009-05-10',
            ])
            ->assertStatus(404);
    }

    public function test_public_enroll_enforces_backend_recaptcha_and_per_lrn_throttle(): void
    {
        EnrollmentSetting::create([
            'start_date' => now()->subDays(5)->format('Y-m-d'),
            'end_date' => now()->addDays(15)->format('Y-m-d'),
            'school_year' => '2026-2027',
            'term' => '1st',
        ]);
        $strand = Strand::create(['code' => 'STEM', 'description' => 'STEM Track']);

        $basePayload = [
            'lrn' => '100000000011',
            'email' => 'freshman1@example.test',
            'last_name' => 'Dela Cruz',
            'first_name' => 'Juan',
            'contact_number' => '09171234567',
            'date_of_birth' => '2009-05-10',
            'gender' => 'Male',
            'civil_status' => 'Single',
            'citizenship' => 'Filipino',
            'religion' => 'Catholic',
            'place_of_birth' => 'Manila',
            'home_address' => 'San Jose',
            'guardian_name' => 'Maria Dela Cruz',
            'guardian_occupation' => 'Teacher',
            'guardian_contact' => '09171234568',
            'strand_id' => $strand->id,
            'current_school_attended' => 'San Jose High School',
            'learning_modality' => 'Face-to-Face',
        ];

        $schoolIp = '198.51.100.5';

        // 1st attempt: missing recaptcha_token fails validation
        $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
            ->postJson('/api/public/enroll', $basePayload)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['recaptcha_token']);

        // 2nd & 3rd attempts: failed Google reCAPTCHA verification rejected with 422
        Http::fake([
            'https://www.google.com/recaptcha/api/siteverify' => Http::response(['success' => false], 200),
        ]);

        for ($i = 0; $i < 2; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
                ->postJson('/api/public/enroll', array_merge($basePayload, [
                    'recaptcha_token' => 'bad-token',
                ]))
                ->assertStatus(422)
                ->assertJsonPath('message', 'CAPTCHA verification failed. Please try again.');
        }

        // 4th attempt for same LRN hits per-LRN ceiling (3 per 10 min)
        $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
            ->postJson('/api/public/enroll', array_merge($basePayload, [
                'recaptcha_token' => 'bad-token',
            ]))
            ->assertStatus(429)
            ->assertHeader('Retry-After');

        // Another freshman from the exact same school IP is NOT blocked
        $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
            ->postJson('/api/public/enroll', array_merge($basePayload, [
                'lrn' => '100000000022',
                'email' => 'freshman2@example.test',
                'recaptcha_token' => 'bad-token',
            ]))
            ->assertStatus(422);
    }

    public function test_auth_mail_throttles_per_email_while_allowing_other_accounts_on_same_ip(): void
    {
        $schoolIp = '198.51.100.5';

        for ($i = 0; $i < 3; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
                ->postJson('/api/email/resend', ['email' => 'alpha@example.test'])
                ->assertStatus(200);
        }

        $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
            ->postJson('/api/email/resend', ['email' => 'alpha@example.test'])
            ->assertStatus(429)
            ->assertHeader('Retry-After')
            ->assertJsonStructure(['message', 'retry_after']);

        $this->withServerVariables(['REMOTE_ADDR' => $schoolIp])
            ->postJson('/api/email/resend', ['email' => 'beta@example.test'])
            ->assertStatus(200);
    }

    public function test_public_polling_has_high_school_safe_ceiling_and_signed_downloads_are_throttled(): void
    {
        $this->getJson('/api/public/maintenance-status')
            ->assertStatus(200)
            ->assertHeader('X-RateLimit-Limit', '300');

        $signedUrl = URL::temporarySignedRoute('cor.print', now()->addMinutes(5), ['id' => 'missing-cor']);

        for ($i = 0; $i < 30; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.9'])
                ->getJson($signedUrl)
                ->assertStatus(404);
        }

        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.9'])
            ->getJson($signedUrl)
            ->assertStatus(429)
            ->assertHeader('Retry-After');
    }

    public function test_spoofed_forwarded_for_header_is_ignored_when_trusted_proxies_is_unset(): void
    {
        $realIp = '203.0.113.50';

        // Attacker tries to rotate X-Forwarded-For on every attempt against the same LRN+IP bucket
        for ($i = 0; $i < 10; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => $realIp])
                ->withHeaders(['X-Forwarded-For' => "192.0.2.{$i}"])
                ->postJson('/api/public/check-lrn', ['lrn' => '100000000099'])
                ->assertStatus(200);
        }

        // 11th request still gets caught under the real REMOTE_ADDR
        $this->withServerVariables(['REMOTE_ADDR' => $realIp])
            ->withHeaders(['X-Forwarded-For' => '192.0.2.250'])
            ->postJson('/api/public/check-lrn', ['lrn' => '100000000099'])
            ->assertStatus(429);
    }
}
