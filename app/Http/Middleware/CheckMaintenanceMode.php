<?php

namespace App\Http\Middleware;

use App\Models\Maintenance;
use Closure;
use DateTimeInterface;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class CheckMaintenanceMode
{
    public const CACHE_KEY = 'system_maintenance_state';

    public const CACHE_TTL_MINUTES = 5;

    /**
     * Get cached maintenance state (enabled flag + activation timestamp).
     */
    public static function getState(): array
    {
        return Cache::remember(
            self::CACHE_KEY,
            now()->addMinutes(self::CACHE_TTL_MINUTES),
            static function (): array {
                $maintenance = Maintenance::query()->first(['is_enabled', 'updated_at']);
                $isEnabled = (bool) ($maintenance?->is_enabled ?? false);

                return [
                    'is_enabled' => $isEnabled,
                    'started_at' => $isEnabled && $maintenance?->updated_at
                        ? $maintenance->updated_at->toIso8601String()
                        : null,
                ];
            }
        );
    }

    /**
     * Check if system maintenance mode is currently enabled (cached).
     */
    public static function isEnabled(): bool
    {
        return (bool) (self::getState()['is_enabled'] ?? false);
    }

    /**
     * Immediately synchronize the cache after an admin toggle.
     */
    public static function syncCache(bool $isEnabled, ?DateTimeInterface $startedAt = null): void
    {
        Cache::put(
            self::CACHE_KEY,
            [
                'is_enabled' => $isEnabled,
                'started_at' => $isEnabled && $startedAt
                    ? Carbon::instance($startedAt)->toIso8601String()
                    : null,
            ],
            now()->addMinutes(self::CACHE_TTL_MINUTES)
        );
    }

    /** Automatically logout */
    public function handle(Request $request, Closure $next): Response
    {
        if (self::isEnabled()) {
            $user = Auth::guard('sanctum')->user() ?? $request->user();

            if (! $user || $user->role !== 'admin') {
                return response()->json([
                    'message' => 'System is currently under maintenance. Please try again later.',
                    'maintenance' => true,
                    'force_logout' => true,
                ], 503);
            }
        }

        return $next($request);
    }
}
