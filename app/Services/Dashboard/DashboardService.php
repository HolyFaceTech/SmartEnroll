<?php

namespace App\Services\Dashboard;

use App\Models\EnrollmentSetting;
use App\Models\Strand;
use App\Models\StudentAcademic;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;

class DashboardService
{
    public const DISPLAY_TIMEZONE = 'Asia/Manila';

    private const CACHE_TTL_SECONDS = 90;

    public function __construct(
        private AcademicDashboardMetrics $academicMetrics,
        private ManagementDashboardMetrics $managementMetrics,
        private GovernanceDashboardMetrics $governanceMetrics
    ) {}

    /** Metadata for initial dashboard filter hydration */
    public function getMeta(User $authUser): array
    {
        $version = self::getCacheVersion();

        $sharedMeta = Cache::remember(
            "dashboard:v2:meta:v{$version}",
            now()->addMinutes(5),
            static function (): array {
                $setting = EnrollmentSetting::latest()->first();

                $schoolYears = StudentAcademic::query()
                    ->join('students', 'student_academics.student_id', '=', 'students.id')
                    ->whereNull('students.deleted_at')
                    ->whereNotNull('student_academics.school_year')
                    ->distinct()
                    ->orderByDesc('student_academics.school_year')
                    ->pluck('student_academics.school_year')
                    ->values();

                if ($setting && ! $schoolYears->contains($setting->school_year)) {
                    $schoolYears->prepend($setting->school_year);
                }

                if ($schoolYears->isEmpty()) {
                    $year = (int) now(self::DISPLAY_TIMEZONE)->format('Y');
                    $schoolYears->push("{$year}-".($year + 1));
                }

                $strands = Strand::query()
                    ->select(['id', 'code', 'description'])
                    ->orderBy('code')
                    ->get();

                return [
                    'active_setting' => $setting ? [
                        'school_year' => $setting->school_year,
                        'term' => $setting->term,
                        'start_date' => $setting->start_date?->format('Y-m-d'),
                        'end_date' => $setting->end_date?->format('Y-m-d'),
                    ] : null,
                    'default_school_year' => $setting?->school_year ?? $schoolYears->first(),
                    'school_years' => $schoolYears,
                    'strands' => $strands,
                ];
            }
        );

        $role = strtolower((string) $authUser->role);

        return array_merge([
            'role' => $role,
            'timezone' => self::DISPLAY_TIMEZONE,
            'capabilities' => [
                'can_view_management' => in_array($role, ['admin', 'head'], true),
                'can_view_governance' => $role === 'admin',
                'can_manage_students' => in_array($role, ['head', 'staff'], true),
                'can_manage_requests' => in_array($role, ['head', 'staff'], true),
                'can_manage_sections' => in_array($role, ['head', 'staff'], true),
                'can_manage_settings' => $role === 'head',
            ],
            'terms' => ['1st', '2nd', '3rd'],
            'grade_levels' => ['11', '12'],
        ], $sharedMeta);
    }

    /** Role-scoped dashboard overview with short-lived caching */
    public function getOverview(User $authUser, array $validatedFilters, bool $forceRefresh = false): array
    {
        $role = strtolower((string) $authUser->role);
        $setting = EnrollmentSetting::latest()->first();
        $nowDisplay = now(self::DISPLAY_TIMEZONE);

        $defaultSy = $setting?->school_year
            ?? StudentAcademic::query()
                ->join('students', 'student_academics.student_id', '=', 'students.id')
                ->whereNull('students.deleted_at')
                ->orderByDesc('student_academics.school_year')
                ->value('student_academics.school_year')
            ?? ($nowDisplay->year.'-'.($nowDisplay->year + 1));

        $startDisplay = ! empty($validatedFilters['start_date'])
            ? Carbon::parse($validatedFilters['start_date'], self::DISPLAY_TIMEZONE)->startOfDay()
            : $nowDisplay->copy()->subDays(29)->startOfDay();

        $endDisplay = ! empty($validatedFilters['end_date'])
            ? Carbon::parse($validatedFilters['end_date'], self::DISPLAY_TIMEZONE)->endOfDay()
            : $nowDisplay->copy()->endOfDay();

        $appTz = config('app.timezone', 'UTC');
        $startDb = $startDisplay->copy()->setTimezone($appTz);
        $endDb = $endDisplay->copy()->setTimezone($appTz);

        $normalizedFilters = [
            'school_year' => $validatedFilters['school_year'] ?? $defaultSy,
            'term' => $validatedFilters['term'] ?? 'all',
            'grade_level' => $validatedFilters['grade_level'] ?? 'all',
            'strand_id' => (! empty($validatedFilters['strand_id']) && $validatedFilters['strand_id'] !== 'all')
                ? $validatedFilters['strand_id']
                : null,
            'start_date' => $startDisplay->format('Y-m-d'),
            'end_date' => $endDisplay->format('Y-m-d'),
        ];

        $version = self::getCacheVersion();
        $cacheKey = "dashboard:v2:v{$version}:".md5($role.'|'.json_encode($normalizedFilters));

        if ($forceRefresh) {
            Cache::forget($cacheKey);
        }

        $payload = Cache::get($cacheKey);
        $wasCached = $payload !== null;

        if ($payload === null) {
            $payload = Cache::lock("lock:{$cacheKey}", 30)->block(30, function () use (
                $cacheKey,
                $authUser,
                $role,
                $setting,
                $normalizedFilters,
                $startDb,
                $endDb,
                $startDisplay,
                $endDisplay
            ) {
                $existing = Cache::get($cacheKey);
                if ($existing !== null) {
                    return $existing;
                }

                $data = [
                    'meta' => [
                        'role' => $role,
                        'generated_at' => now(self::DISPLAY_TIMEZONE)->toIso8601String(),
                        'timezone' => self::DISPLAY_TIMEZONE,
                        'cached' => false,
                        'filters_applied' => $normalizedFilters,
                        'enrollment_window' => $this->resolveEnrollmentWindow($setting),
                    ],
                    'shared' => $this->academicMetrics->build(
                        $authUser,
                        $normalizedFilters,
                        $startDb,
                        $endDb,
                        self::DISPLAY_TIMEZONE
                    ),
                ];

                if (in_array($role, ['admin', 'head'], true)) {
                    $data['management'] = $this->managementMetrics->build(
                        $role,
                        $normalizedFilters,
                        $startDb,
                        $endDb,
                        $startDisplay,
                        $endDisplay,
                        self::DISPLAY_TIMEZONE
                    );
                }

                if ($role === 'admin') {
                    $data['system_governance'] = $this->governanceMetrics->build(self::DISPLAY_TIMEZONE);
                }

                Cache::put($cacheKey, $data, now()->addSeconds(self::CACHE_TTL_SECONDS));

                return $data;
            });
        }

        $payload['meta']['cached'] = $wasCached;
        $payload['shared']['recent_activity'] = $this->academicMetrics->getRecentActivity(
            $authUser,
            self::DISPLAY_TIMEZONE
        );

        return $payload;
    }

    /** Enrollment Window */
    private function resolveEnrollmentWindow(?EnrollmentSetting $setting): array
    {
        if (! $setting || ! $setting->start_date || ! $setting->end_date) {
            return [
                'is_configured' => false,
                'is_open' => false,
                'state' => 'unconfigured',
                'school_year' => null,
                'term' => null,
                'start_date' => null,
                'end_date' => null,
                'days_remaining' => 0,
            ];
        }

        $today = now(self::DISPLAY_TIMEZONE)->startOfDay();
        $start = Carbon::parse($setting->start_date->format('Y-m-d'), self::DISPLAY_TIMEZONE)->startOfDay();
        $end = Carbon::parse($setting->end_date->format('Y-m-d'), self::DISPLAY_TIMEZONE)->startOfDay();

        if ($today->lt($start)) {
            $state = 'upcoming';
            $isOpen = false;
            $daysRemaining = (int) $today->diffInDays($start);
        } elseif ($today->gt($end)) {
            $state = 'closed';
            $isOpen = false;
            $daysRemaining = 0;
        } else {
            $state = 'open';
            $isOpen = true;
            $daysRemaining = (int) $today->diffInDays($end);
        }

        return [
            'is_configured' => true,
            'is_open' => $isOpen,
            'state' => $state,
            'school_year' => $setting->school_year,
            'term' => $setting->term,
            'start_date' => $start->format('Y-m-d'),
            'end_date' => $end->format('Y-m-d'),
            'days_remaining' => $daysRemaining,
        ];
    }

    /** Cache */
    public const CACHE_VERSION_KEY = 'dashboard:v2:version';

    public static function getCacheVersion(): int
    {
        return (int) Cache::get(self::CACHE_VERSION_KEY, 1);
    }

    public static function bumpCacheVersion(): void
    {
        Cache::put(
            self::CACHE_VERSION_KEY,
            self::getCacheVersion() + 1,
            now()->addDays(7)
        );
    }
}
