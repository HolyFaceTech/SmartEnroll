<?php

namespace Tests\Feature;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Mail\UserUpdated;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        CheckMaintenanceMode::syncCache(false);
    }

    public function test_security_headers_are_applied_to_responses(): void
    {
        $response = $this->getJson('/api/public/maintenance-status');

        $response->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    }

    public function test_sanctum_tokens_have_finite_expiration_and_reverb_restricts_origins(): void
    {
        $this->assertNotNull(config('sanctum.expiration'));
        $this->assertGreaterThan(0, (int) config('sanctum.expiration'));

        $reverbOrigins = config('reverb.apps.apps.0.allowed_origins');
        $this->assertIsArray($reverbOrigins);
        $this->assertNotSame(['*'], $reverbOrigins);
    }

    public function test_password_update_email_never_exposes_plaintext_password(): void
    {
        Mail::fake();

        $admin = User::create([
            'first_name' => 'Admin',
            'last_name' => 'Root',
            'email' => 'admin.sec@example.test',
            'password' => Hash::make('Password!123'),
            'role' => 'admin',
            'status' => 'active',
            'contact_number' => '09171234567',
            'birthday' => '1995-01-01',
            'gender' => 'Male',
            'email_verified_at' => now(),
        ]);

        $staff = User::create([
            'first_name' => 'Staff',
            'last_name' => 'User',
            'email' => 'staff.sec@example.test',
            'password' => Hash::make('OldPass!123'),
            'role' => 'staff',
            'status' => 'active',
            'contact_number' => '09171234568',
            'birthday' => '1998-02-02',
            'gender' => 'Female',
            'email_verified_at' => now(),
        ]);

        Sanctum::actingAs($admin);

        $this->putJson("/api/users/{$staff->id}", [
            'first_name' => 'Staff',
            'last_name' => 'User',
            'email' => 'staff.sec@example.test',
            'password' => 'UltraSecret!999',
            'role' => 'staff',
            'status' => 'active',
            'contact_number' => '09171234568',
            'birthday' => '1998-02-02',
            'gender' => 'Female',
        ])->assertOk();

        Mail::assertQueued(UserUpdated::class, function (UserUpdated $mail) {
            return $mail->hasTo('staff.sec@example.test')
                && ($mail->changes['password'] ?? '') !== 'UltraSecret!999'
                && ! str_contains(json_encode($mail->changes), 'UltraSecret!999');
        });
    }

    public function test_cor_generate_url_validates_payload_and_sanitizes_pdf_filename(): void
    {
        $head = User::create([
            'first_name' => 'Head',
            'last_name' => 'User',
            'email' => 'head.cor@example.test',
            'password' => Hash::make('Password!123'),
            'role' => 'head',
            'status' => 'active',
            'email_verified_at' => now(),
        ]);

        Sanctum::actingAs($head);

        // Missing required info fields -> 422
        $this->postJson('/api/cor/generate-url', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['info', 'info.name', 'info.lrn']);

        // Dangerous characters in student name are stripped from Content-Disposition header
        $res = $this->postJson('/api/cor/generate-url', [
            'info' => [
                'name' => 'Juan "../; evil.pdf',
                'lrn' => '109400000042',
                'grade_level' => '11',
                'term' => '1st',
                'strand' => 'STEM',
                'section_name' => 'STEM-11A',
                'school_year' => '2026-2027',
            ],
            'subjects' => [],
            'fees' => [],
            'total_fees' => 0,
        ])->assertOk();

        $pdfRes = $this->get($res->json('url'))->assertOk();
        $disposition = (string) $pdfRes->headers->get('Content-Disposition');
        $this->assertStringNotContainsString('..', $disposition);
        $this->assertStringNotContainsString('/', $disposition);
    }
}
