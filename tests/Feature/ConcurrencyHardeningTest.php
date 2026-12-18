<?php

namespace Tests\Feature;

use App\Events\SidebarIndicatorsUpdated;
use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\ActivityLog;
use App\Models\EnrollmentSetting;
use App\Models\Strand;
use App\Models\Student;
use App\Models\User;
use App\Services\Dashboard\DashboardService;
use App\Services\Sidebar\SidebarIndicatorService;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ConcurrencyHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        CheckMaintenanceMode::syncCache(false);
        config()->set('app.sidebar_broadcast_debounce_seconds', 0);
    }

    public function test_public_settings_and_strands_are_cached_and_auto_invalidated_on_mutation(): void
    {
        $setting = EnrollmentSetting::create([
            'start_date' => '2026-06-01',
            'end_date' => '2026-07-01',
            'school_year' => '2026-2027',
            'term' => '1st',
        ]);
        $strand = Strand::create([
            'code' => 'STEM',
            'description' => 'Science & Math',
        ]);

        // Warm caches
        $this->getJson('/api/public/settings')
            ->assertOk()
            ->assertJsonPath('term', '1st');
        $this->assertTrue(Cache::has('public_enrollment_settings'));

        $this->getJson('/api/public/strands')
            ->assertOk()
            ->assertJsonCount(1);
        $this->assertTrue(Cache::has('public_strands'));

        // Updating models automatically clears caches
        $setting->update(['term' => '2nd']);
        $this->assertFalse(Cache::has('public_enrollment_settings'));
        $this->getJson('/api/public/settings')
            ->assertOk()
            ->assertJsonPath('term', '2nd');

        $strand->update(['code' => 'ABM']);
        $this->assertFalse(Cache::has('public_strands'));
        $this->getJson('/api/public/strands')
            ->assertOk()
            ->assertJsonPath('0.code', 'ABM');
    }

    public function test_activity_log_creation_does_not_thrash_dashboard_cache_version(): void
    {
        $user = User::create([
            'first_name' => 'Audit',
            'last_name' => 'Tester',
            'email' => 'audit.cache@example.test',
            'password' => Hash::make('Password!123'),
            'role' => 'admin',
            'status' => 'active',
            'email_verified_at' => now(),
        ]);

        $versionBefore = DashboardService::getCacheVersion();

        ActivityLog::create([
            'user_id' => $user->id,
            'action' => 'login',
            'description' => 'Logged in',
            'ip_address' => '127.0.0.1',
        ]);

        $this->assertSame($versionBefore, DashboardService::getCacheVersion());

        // Creating a student still bumps dashboard cache version
        Student::create([
            'lrn' => '109900000001',
            'first_name' => 'Juan',
            'last_name' => 'Dela Cruz',
            'email' => 'juan.cache@example.test',
            'contact_number' => '09171234567',
            'status' => 'pending',
        ]);

        $this->assertGreaterThan($versionBefore, DashboardService::getCacheVersion());
    }

    public function test_sidebar_broadcast_is_queued_and_respects_debounce_window(): void
    {
        Event::fake([SidebarIndicatorsUpdated::class]);

        $event = new SidebarIndicatorsUpdated('sidebar.registrar', ['students' => 1, 'requests' => 0]);
        $this->assertInstanceOf(ShouldBroadcast::class, $event);
        $this->assertNotInstanceOf(ShouldBroadcastNow::class, $event);

        // Enable 5-second debounce window
        config()->set('app.sidebar_broadcast_debounce_seconds', 5);

        $service = app(SidebarIndicatorService::class);
        $service->broadcastRegistrar();
        $service->broadcastRegistrar();
        $service->broadcastRegistrar();

        // Only 1 broadcast should fire inside the debounce window
        Event::assertDispatchedTimes(SidebarIndicatorsUpdated::class, 1);
    }
}
