<?php

namespace App\Providers;

use App\Models\ActivityLog;
use App\Models\EnrollmentSetting;
use App\Models\Request as DocumentRequest;
use App\Models\Strand;
use App\Models\Student;
use App\Services\Dashboard\DashboardService;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureRateLimiting();

        // Invalidate dashboard analytics only on academic/request mutations (not every ActivityLog login/view)
        $invalidateDashboard = static fn () => DashboardService::bumpCacheVersion();
        Student::created($invalidateDashboard);
        DocumentRequest::created($invalidateDashboard);

        // Auto-invalidate cached public reference endpoints whenever records change
        $forgetSettings = static fn () => Cache::forget('public_enrollment_settings');
        EnrollmentSetting::saved($forgetSettings);
        EnrollmentSetting::deleted($forgetSettings);

        $forgetStrands = static fn () => Cache::forget('public_strands');
        Strand::saved($forgetStrands);
        Strand::deleted($forgetStrands);
        Strand::restored($forgetStrands);
    }

    /**
     * Register named rate limiters for public, auth, portal, and signed routes.
     */
    protected function configureRateLimiting(): void
    {
        // Public high-frequency polling (school Wi-Fi / CGNAT safe)
        RateLimiter::for('public-polling', function (Request $request): Limit {
            return $this->withThrottleResponse(
                Limit::perMinute(300)->by('public-polling|ip:'.$request->ip()),
                'Too many status checks'
            );
        });

        // Public reference reads (settings, strands)
        RateLimiter::for('public-read', function (Request $request): Limit {
            return $this->withThrottleResponse(
                Limit::perMinute(180)->by('public-read|ip:'.$request->ip()),
                'Too many requests'
            );
        });

        // Public LRN & enrollment status lookups
        RateLimiter::for('public-lookup', function (Request $request): array {
            $ip = (string) $request->ip();
            $lrn = $this->normalizeLrn($request);

            $limits = [
                $this->withThrottleResponse(
                    Limit::perMinute(90)->by("public-lookup|ip:{$ip}"),
                    'Too many lookup attempts'
                ),
            ];

            if ($lrn !== '') {
                $limits[] = $this->withThrottleResponse(
                    Limit::perMinute(10)->by("public-lookup|lrn:{$lrn}|ip:{$ip}"),
                    'Too many lookup attempts for this LRN'
                );
            }

            return $limits;
        });

        // Public PII verification (LRN + Date of Birth)
        RateLimiter::for('public-verify-pii', function (Request $request): array {
            $ip = (string) $request->ip();
            $lrn = $this->normalizeLrn($request);

            $limits = [
                $this->withThrottleResponse(
                    Limit::perMinute(60)->by("public-verify-pii|ip:{$ip}"),
                    'Too many verification attempts'
                ),
            ];

            if ($lrn !== '') {
                $limits[] = $this->withThrottleResponse(
                    Limit::perMinutes(decayMinutes: 5, maxAttempts: 5)->by("public-verify-pii|lrn:{$lrn}"),
                    'Too many verification attempts for this LRN'
                );
            }

            return $limits;
        });

        // Public freshman enrollment submission (generous IP for school kiosks + tight per-LRN/email)
        RateLimiter::for('public-enroll', function (Request $request): array {
            $ip = (string) $request->ip();
            $lrn = $this->normalizeLrn($request);
            $email = $this->normalizeEmail($request);

            $limits = [
                $this->withThrottleResponse(
                    Limit::perMinute(40)->by("public-enroll|ip:{$ip}"),
                    'Too many enrollment submissions from this network'
                ),
            ];

            if ($lrn !== '') {
                $limits[] = $this->withThrottleResponse(
                    Limit::perMinutes(decayMinutes: 10, maxAttempts: 3)->by("public-enroll|lrn:{$lrn}"),
                    'Too many enrollment attempts for this LRN'
                );
            }

            if ($email !== '') {
                $limits[] = $this->withThrottleResponse(
                    Limit::perMinutes(decayMinutes: 10, maxAttempts: 3)->by("public-enroll|email:{$email}"),
                    'Too many enrollment attempts for this email address'
                );
            }

            return $limits;
        });

        // Public document request submission
        RateLimiter::for('public-request', function (Request $request): array {
            $ip = (string) $request->ip();
            $lrn = $this->normalizeLrn($request);

            $limits = [
                $this->withThrottleResponse(
                    Limit::perMinute(40)->by("public-request|ip:{$ip}"),
                    'Too many document requests from this network'
                ),
            ];

            if ($lrn !== '') {
                $limits[] = $this->withThrottleResponse(
                    Limit::perMinutes(decayMinutes: 10, maxAttempts: 3)->by("public-request|lrn:{$lrn}"),
                    'Too many document request submissions for this LRN'
                );
            }

            return $limits;
        });

        // Authentication: login IP safety net (failed-attempt per email+ip handled in AuthController)
        RateLimiter::for('auth-login', function (Request $request): Limit {
            return $this->withThrottleResponse(
                Limit::perMinute(60)->by('auth-login|ip:'.$request->ip()),
                'Too many login requests from this network'
            );
        });

        // Authentication: forgot-password & resend verification (protects inbox + SMTP quota)
        RateLimiter::for('auth-mail', function (Request $request): array {
            $ip = (string) $request->ip();
            $email = $this->normalizeEmail($request);

            $limits = [
                $this->withThrottleResponse(
                    Limit::perMinute(30)->by("auth-mail|ip:{$ip}"),
                    'Too many email requests from this network'
                ),
            ];

            if ($email !== '') {
                $limits[] = $this->withThrottleResponse(
                    Limit::perMinutes(decayMinutes: 5, maxAttempts: 3)->by("auth-mail|email:{$email}"),
                    'Too many email requests for this account'
                );
            }

            return $limits;
        });

        // Authentication: password reset submission
        RateLimiter::for('auth-reset', function (Request $request): array {
            $ip = (string) $request->ip();
            $email = $this->normalizeEmail($request);

            $limits = [
                $this->withThrottleResponse(
                    Limit::perMinute(30)->by("auth-reset|ip:{$ip}"),
                    'Too many password reset attempts'
                ),
            ];

            if ($email !== '') {
                $limits[] = $this->withThrottleResponse(
                    Limit::perMinutes(decayMinutes: 5, maxAttempts: 5)->by("auth-reset|email:{$email}|ip:{$ip}"),
                    'Too many password reset attempts for this account'
                );
            }

            return $limits;
        });

        // Authentication: email verification link
        RateLimiter::for('auth-verify-link', function (Request $request): array {
            $ip = (string) $request->ip();
            $id = (string) $request->route('id', '');

            $limits = [
                $this->withThrottleResponse(
                    Limit::perMinute(60)->by("auth-verify-link|ip:{$ip}"),
                    'Too many verification requests'
                ),
            ];

            if ($id !== '') {
                $limits[] = $this->withThrottleResponse(
                    Limit::perMinute(10)->by("auth-verify-link|id:{$id}|ip:{$ip}"),
                    'Too many verification requests for this link'
                );
            }

            return $limits;
        });

        // Authenticated Portal: Read operations (per user_id)
        RateLimiter::for('portal-read', function (Request $request): Limit {
            return $this->withThrottleResponse(
                Limit::perMinute(120)->by('portal-read|'.$this->portalKey($request)),
                'Too many requests'
            );
        });

        // Authenticated Portal: Standard Write/CRUD operations (per user_id)
        RateLimiter::for('portal-write', function (Request $request): Limit {
            return $this->withThrottleResponse(
                Limit::perMinute(60)->by('portal-write|'.$this->portalKey($request)),
                'Too many write requests'
            );
        });

        // Authenticated Portal: Heavy Imports, Exports, Reports, Bulk Delete, Prune, ZIP (per user_id)
        RateLimiter::for('portal-heavy', function (Request $request): Limit {
            return $this->withThrottleResponse(
                Limit::perMinute(20)->by('portal-heavy|'.$this->portalKey($request)),
                'Too many heavy operations'
            );
        });

        // Authenticated Portal: Critical System Actions (Backups creation, Maintenance toggle)
        RateLimiter::for('portal-critical', function (Request $request): Limit {
            return $this->withThrottleResponse(
                Limit::perMinute(5)->by('portal-critical|'.$this->portalKey($request)),
                'Too many critical system requests'
            );
        });

        // Public Signed Print/Download URLs
        RateLimiter::for('signed-downloads', function (Request $request): Limit {
            return $this->withThrottleResponse(
                Limit::perMinute(30)->by('signed-downloads|ip:'.$request->ip()),
                'Too many download requests'
            );
        });

        // Private Signed Student Media / Document Previews (school Wi-Fi safe for table thumbnails)
        RateLimiter::for('signed-media', function (Request $request): Limit {
            return $this->withThrottleResponse(
                Limit::perMinute(300)->by('signed-media|ip:'.$request->ip()),
                'Too many file preview requests'
            );
        });
    }

    private function normalizeLrn(Request $request): string
    {
        return preg_replace('/\D+/', '', (string) $request->input('lrn', '')) ?? '';
    }

    private function normalizeEmail(Request $request): string
    {
        return Str::transliterate(Str::lower(trim((string) $request->input('email', ''))));
    }

    private function portalKey(Request $request): string
    {
        $user = $request->user();

        return $user
            ? 'user:'.$user->getAuthIdentifier()
            : 'ip:'.$request->ip();
    }

    private function withThrottleResponse(Limit $limit, string $prefix): Limit
    {
        return $limit->response(function (Request $request, array $headers) use ($prefix) {
            $retryAfter = max(1, (int) ($headers['Retry-After'] ?? 60));
            $waitLabel = $this->formatRetryAfter($retryAfter);

            return response()->json([
                'message' => "{$prefix}. Please try again in {$waitLabel}.",
                'retry_after' => $retryAfter,
            ], 429, $headers);
        });
    }

    private function formatRetryAfter(int $seconds): string
    {
        if ($seconds < 60) {
            return $seconds === 1 ? '1 second' : "{$seconds} seconds";
        }

        $minutes = intdiv($seconds, 60);
        $remainingSeconds = $seconds % 60;

        $minuteText = $minutes === 1 ? '1 minute' : "{$minutes} minutes";

        if ($remainingSeconds === 0) {
            return $minuteText;
        }

        $secondText = $remainingSeconds === 1 ? '1 second' : "{$remainingSeconds} seconds";

        return "{$minuteText} and {$secondText}";
    }
}
