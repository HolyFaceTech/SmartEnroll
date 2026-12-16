<?php

namespace App\Http\Controllers;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\ActivityLog;
use App\Models\Maintenance;
use App\Models\Status;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class MaintenanceController extends Controller
{
    /** Security Role: Strictly Admin Only */
    private function checkAccess($authUser): void
    {
        if (! $authUser || $authUser->role !== 'admin') {
            abort(403, 'Unauthorized Access. Only administrators have permission to manage Maintenance Mode.');
        }
    }

    /** Generate a traceable reference ID for safe 500 responses */
    private function generateErrorRef(): string
    {
        return 'ERR-'.now()->format('YmdHis').'-'.Str::upper(Str::random(4));
    }

    /**
     * Public read-only maintenance status + server-synced elapsed time +
     * oldest-first paginated active statuses (3 per page).
     */
    public function getPublicStatus(Request $request)
    {
        try {
            $perPage = min(max((int) $request->input('per_page', 3), 1), 30);
            $state = CheckMaintenanceMode::getState();
            $isEnabled = is_array($state)
                ? (bool) ($state['is_enabled'] ?? false)
                : (bool) $state;

            if (! $isEnabled) {
                return response()->json([
                    'is_enabled' => false,
                    'started_at' => null,
                    'server_time' => now()->toIso8601String(),
                    'elapsed_ms' => 0,
                    'statuses' => [],
                    'pagination' => [
                        'current_page' => 1,
                        'last_page' => 1,
                        'per_page' => $perPage,
                        'total' => 0,
                        'has_more' => false,
                    ],
                ], 200);
            }

            $serverNow = now();
            $rawStartedAt = is_array($state) ? ($state['started_at'] ?? null) : null;
            $startedAt = ! empty($rawStartedAt)
                ? Carbon::parse($rawStartedAt)
                : $serverNow;
            $elapsedMs = (int) max(0, ($serverNow->timestamp - $startedAt->timestamp) * 1000);

            $page = max((int) $request->input('page', 1), 1);
            $statusCacheKey = "public_maintenance_statuses:p{$page}:pp{$perPage}";

            $cachedStatuses = Cache::remember(
                $statusCacheKey,
                now()->addSeconds(5),
                static function () use ($perPage, $page): array {
                    $paginator = Status::query()
                        ->select(['id', 'name', 'description', 'status', 'created_at'])
                        ->where('status', 'processing')
                        ->orderBy('created_at', 'asc')
                        ->orderBy('id', 'asc')
                        ->paginate($perPage, ['*'], 'page', $page);

                    return [
                        'items' => $paginator->items(),
                        'pagination' => [
                            'current_page' => $paginator->currentPage(),
                            'last_page' => $paginator->lastPage(),
                            'per_page' => $paginator->perPage(),
                            'total' => $paginator->total(),
                            'has_more' => $paginator->hasMorePages(),
                        ],
                    ];
                }
            );

            return response()->json([
                'is_enabled' => true,
                'started_at' => $startedAt->toIso8601String(),
                'server_time' => $serverNow->toIso8601String(),
                'elapsed_ms' => $elapsedMs,
                'statuses' => $cachedStatuses['items'],
                'pagination' => $cachedStatuses['pagination'],
            ], 200);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (QueryException $e) {
            $ref = $this->generateErrorRef();
            Log::error("MaintenanceController getPublicStatus DB Error [{$ref}]: ".$e->getMessage().' on line '.$e->getLine());

            return response()->json([
                'message' => "Unable to verify system maintenance status due to a database issue. (Ref: {$ref})",
                'error_ref' => $ref,
            ], 500);
        } catch (Throwable $e) {
            $ref = $this->generateErrorRef();
            Log::error("MaintenanceController getPublicStatus Error [{$ref}]: ".$e->getMessage().' on line '.$e->getLine());

            return response()->json([
                'message' => "Unable to verify system maintenance status due to a server error. (Ref: {$ref})",
                'error_ref' => $ref,
            ], 500);
        }
    }

    /**
     * Admin: Fetch current singleton maintenance status for UI hydration.
     */
    public function index()
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $maintenance = Maintenance::query()->first();
            $activeStatusesCount = Status::query()
                ->where('status', 'processing')
                ->count();

            return response()->json([
                'is_enabled' => (bool) ($maintenance?->is_enabled ?? false),
                'updated_at' => $maintenance?->updated_at,
                'active_statuses_count' => $activeStatusesCount,
            ], 200);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (QueryException $e) {
            $ref = $this->generateErrorRef();
            Log::error("MaintenanceController index DB Error [{$ref}]: ".$e->getMessage().' on line '.$e->getLine());

            return response()->json([
                'message' => "Failed to load maintenance settings due to a database error. (Ref: {$ref})",
                'error_ref' => $ref,
            ], 500);
        } catch (Throwable $e) {
            $ref = $this->generateErrorRef();
            Log::error("MaintenanceController index Error [{$ref}]: ".$e->getMessage().' on line '.$e->getLine());

            return response()->json([
                'message' => "An unexpected error occurred while loading maintenance settings. (Ref: {$ref})",
                'error_ref' => $ref,
            ], 500);
        }
    }

    /**
     * Admin: Activate or deactivate maintenance mode on the single-row record.
     * Activating requires at least one active "processing" status and
     * automatically revokes all active Head & Staff Sanctum tokens.
     */
    public function toggleMaintenance(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $validated = $request->validate([
                'is_enabled' => 'required|boolean',
            ], [
                'is_enabled.required' => 'Maintenance mode state is required.',
                'is_enabled.boolean' => 'Maintenance mode state must be true or false.',
            ]);

            $targetState = (bool) $validated['is_enabled'];
            $statusLabel = $targetState ? 'ENABLED' : 'DISABLED';

            $result = DB::transaction(function () use ($authUser, $request, $targetState) {
                $maintenance = Maintenance::query()->lockForUpdate()->first();

                if ($maintenance && (bool) $maintenance->is_enabled === $targetState) {
                    return [
                        'conflict' => true,
                        'no_processing' => false,
                        'maintenance' => $maintenance,
                        'revoked_sessions' => 0,
                    ];
                }

                if ($targetState && ! Status::query()->where('status', 'processing')->exists()) {
                    return [
                        'conflict' => false,
                        'no_processing' => true,
                        'maintenance' => $maintenance,
                        'revoked_sessions' => 0,
                    ];
                }

                if (! $maintenance) {
                    $maintenance = Maintenance::create([
                        'is_enabled' => $targetState,
                    ]);
                } else {
                    $maintenance->update([
                        'is_enabled' => $targetState,
                    ]);
                }

                $revokedSessions = 0;

                if ($targetState) {
                    $revokedSessions = PersonalAccessToken::query()
                        ->where('tokenable_type', (new User)->getMorphClass())
                        ->whereIn(
                            'tokenable_id',
                            User::withTrashed()
                                ->whereIn('role', ['head', 'staff'])
                                ->select('id')
                        )
                        ->delete();
                }

                $logDescription = $targetState
                    ? "Enabled maintenance mode (Auto-logged out {$revokedSessions} active Head/Staff session(s))"
                    : 'Disabled maintenance mode';

                ActivityLog::create([
                    'user_id' => $authUser->id,
                    'action' => 'maintenance',
                    'description' => $logDescription,
                    'ip_address' => $request->ip(),
                ]);

                return [
                    'conflict' => false,
                    'no_processing' => false,
                    'maintenance' => $maintenance,
                    'revoked_sessions' => $revokedSessions,
                ];
            });

            if (! empty($result['no_processing'])) {
                return response()->json([
                    'message' => 'Cannot activate Maintenance Mode. Please add at least one active "processing" status first.',
                    'is_enabled' => (bool) ($result['maintenance']?->is_enabled ?? false),
                    'active_statuses_count' => 0,
                ], 422);
            }

            CheckMaintenanceMode::syncCache(
                (bool) $result['maintenance']->is_enabled,
                $result['maintenance']->updated_at
            );

            if ($result['conflict']) {
                return response()->json([
                    'message' => "System Maintenance Mode is already {$statusLabel}.",
                    'is_enabled' => (bool) $result['maintenance']->is_enabled,
                    'updated_at' => $result['maintenance']->updated_at,
                ], 409);
            }

            return response()->json([
                'message' => "System Maintenance Mode has been {$statusLabel} successfully!",
                'is_enabled' => (bool) $result['maintenance']->is_enabled,
                'updated_at' => $result['maintenance']->updated_at,
                'revoked_sessions' => $result['revoked_sessions'],
            ], 200);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (QueryException $e) {
            $ref = $this->generateErrorRef();
            Log::error("MaintenanceController toggle DB Error [{$ref}]: ".$e->getMessage().' on line '.$e->getLine());

            return response()->json([
                'message' => "Unable to update maintenance mode due to a database error. (Ref: {$ref})",
                'error_ref' => $ref,
            ], 500);
        } catch (Throwable $e) {
            $ref = $this->generateErrorRef();
            Log::error("MaintenanceController toggle Error [{$ref}]: ".$e->getMessage().' on line '.$e->getLine());

            return response()->json([
                'message' => "An unexpected error occurred while updating maintenance mode. (Ref: {$ref})",
                'error_ref' => $ref,
            ], 500);
        }
    }
}
