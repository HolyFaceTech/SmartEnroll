<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Services\Sidebar\SidebarIndicatorService;
use Carbon\Carbon;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class ActivityLogController extends Controller
{
    private const RETENTION_DAYS = 30;

    private const DELETE_CHUNK_SIZE = 5000;

    /** Security Role (Read) - All Users */
    private function checkReadAccess($authUser)
    {
        if (! in_array($authUser->role, ['admin', 'head', 'staff'])) {
            abort(403, 'Unauthorized Access. You do not have permission to view activity logs.');
        }
    }

    /** Security Role (Export, Bulk Delete & Prune) - Admin ONLY */
    private function checkAdminAccess($authUser)
    {
        if ($authUser->role !== 'admin') {
            abort(403, 'Unauthorized Access. You do not have permission to manage activity logs.');
        }
    }

    /** Soft-delete matching logs in bounded chunks to prevent long table locks */
    private function chunkedSoftDelete($baseQuery): int
    {
        $totalDeleted = 0;

        do {
            $ids = (clone $baseQuery)
                ->limit(self::DELETE_CHUNK_SIZE)
                ->pluck('id');

            if ($ids->isEmpty()) {
                break;
            }

            $deleted = ActivityLog::whereIn('id', $ids)->delete();
            $totalDeleted += $deleted;
        } while ($ids->count() === self::DELETE_CHUNK_SIZE);

        return $totalDeleted;
    }

    /** Sanitize CSV Cell to prevent CSV Formula Injection */
    private function sanitizeCsvCell($value): string
    {
        $stringValue = (string) ($value ?? '');

        if ($stringValue !== '' && in_array($stringValue[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$stringValue;
        }

        return $stringValue;
    }

    /** Global Retention Summary Metadata (Admin ONLY, Independent of Filters/Search) */
    private function buildSummary(Carbon $cutoffDate): array
    {
        return [
            'retention_days' => self::RETENTION_DAYS,
            'total_logs' => ActivityLog::count(),
            'prunable_count' => ActivityLog::where('created_at', '<=', $cutoffDate)->count(),
            'cutoff_date' => $cutoffDate->toIso8601String(),
        ];
    }

    /** DataTable */
    public function index(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkReadAccess($authUser);

            $now = now();
            $cutoffDate = $now->copy()->subDays(self::RETENTION_DAYS);

            $query = ActivityLog::with([
                'user:id,first_name,middle_name,last_name,suffix,email,role,deleted_at',
            ]);

            if ($authUser->role !== 'admin') {
                $query->where('user_id', $authUser->id);
            }

            if ($request->filled('search')) {
                $searchTerm = trim($request->input('search'));
                $like = '%'.$searchTerm.'%';

                $query->where(function ($q) use ($like, $searchTerm, $authUser) {
                    $q->where('action', 'LIKE', $like)
                        ->orWhere('description', 'LIKE', $like)
                        ->orWhere('ip_address', 'LIKE', $like)
                        ->orWhereHas('user', function ($userQuery) use ($like) {
                            $userQuery->withTrashed()->where(function ($uq) use ($like) {
                                $uq->where('first_name', 'LIKE', $like)
                                    ->orWhere('last_name', 'LIKE', $like)
                                    ->orWhere('middle_name', 'LIKE', $like)
                                    ->orWhere('suffix', 'LIKE', $like)
                                    ->orWhere('email', 'LIKE', $like)
                                    ->orWhereRaw(
                                        "CONCAT_WS(' ', first_name, NULLIF(middle_name, ''), last_name, NULLIF(suffix, '')) LIKE ?",
                                        [$like]
                                    )
                                    ->orWhereRaw(
                                        "CONCAT(first_name, ' ', last_name) LIKE ?",
                                        [$like]
                                    );
                            });
                        });

                    if ($authUser->role === 'admin' && stripos('deleted user', $searchTerm) !== false) {
                        $q->orWhereNull('user_id');
                    }
                });
            }

            if ($request->has('action') && $request->action != '') {
                $query->where('action', $request->action);
            }

            if ($authUser->role === 'admin' && $request->has('role') && $request->role != '') {
                $roleFilter = $request->role;
                $query->whereHas('user', function ($userQuery) use ($roleFilter) {
                    $userQuery->withTrashed()->where('role', $roleFilter);
                });
            }

            $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
            $logs = $query->latest()->paginate($perPage);

            $logs->through(function ($log) use ($now, $cutoffDate) {
                $log->user_full_name = $log->user->full_name;
                $log->user_email = $log->user->email ?? 'N/A';
                $log->days_old = $log->created_at
                    ? max(0, (int) floor($log->created_at->diffInDays($now)))
                    : 0;
                $log->is_prunable = $log->created_at
                    ? $log->created_at->lte($cutoffDate)
                    : false;

                return $log;
            });

            $summary = $authUser->role === 'admin'
                ? $this->buildSummary($cutoffDate)
                : null;

            return response()->json(array_merge($logs->toArray(), [
                'summary' => $summary,
            ]));

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('ActivityLogController index Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load activity log records.'], 500);
        }
    }

    /** Export CSV */
    public function exportCsv(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAdminAccess($authUser);

            $validated = $request->validate([
                'start_date' => 'required|date',
                'end_date' => 'required|date|after_or_equal:start_date',
            ]);

            $startDate = Carbon::parse($validated['start_date'])->startOfDay();
            $endDate = Carbon::parse($validated['end_date'])->endOfDay();

            $baseQuery = ActivityLog::with([
                'user:id,first_name,middle_name,last_name,suffix,email,role,deleted_at',
            ])->whereBetween('created_at', [$startDate, $endDate]);

            $totalCount = (clone $baseQuery)->count();

            if ($totalCount === 0) {
                return response()->json([
                    'message' => 'No activity logs found within the selected date range.',
                ], 422);
            }

            $maxId = (clone $baseQuery)->max('id');

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'export_csv',
                'description' => "Exported CSV activity logs ({$totalCount} record(s)): {$validated['start_date']} to {$validated['end_date']}",
                'ip_address' => $request->ip(),
            ]);

            $fileName = "activity_logs_{$validated['start_date']}_to_{$validated['end_date']}.csv";

            return response()->streamDownload(function () use ($baseQuery, $maxId) {
                $handle = fopen('php://output', 'w');

                fwrite($handle, "\xEF\xBB\xBF");

                fputcsv($handle, [
                    'Name',
                    'Email',
                    'Action',
                    'Description',
                    'IP Address',
                    'Created At',
                ]);

                (clone $baseQuery)
                    ->where('id', '<=', $maxId)
                    ->orderByDesc('created_at')
                    ->orderByDesc('id')
                    ->chunk(500, function ($logs) use ($handle) {
                        foreach ($logs as $log) {
                            $fullName = $log->user->full_name;
                            $email = $log->user->email ?? 'N/A';

                            fputcsv($handle, [
                                $this->sanitizeCsvCell($fullName),
                                $this->sanitizeCsvCell($email),
                                $this->sanitizeCsvCell(strtoupper($log->action)),
                                $this->sanitizeCsvCell($log->description),
                                $this->sanitizeCsvCell($log->ip_address ?? 'N/A'),
                                $log->created_at ? $log->created_at->format('Y-m-d h:i:s A') : 'N/A',
                            ]);
                        }
                    });

                fclose($handle);
            }, $fileName, [
                'Content-Type' => 'text/csv; charset=UTF-8',
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('ActivityLogController exportCsv Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to export activity logs due to server error.'], 500);
        }
    }

    /** Count Activity Logs in Date Range (for Delete Confirmation Preview) */
    public function countByDateRange(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAdminAccess($authUser);

            $validated = $request->validate([
                'start_date' => 'required|date',
                'end_date' => 'required|date|after_or_equal:start_date',
            ]);

            $startDate = Carbon::parse($validated['start_date'])->startOfDay();
            $endDate = Carbon::parse($validated['end_date'])->endOfDay();

            $count = ActivityLog::whereBetween('created_at', [$startDate, $endDate])->count();

            return response()->json([
                'count' => (int) $count,
            ]);
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('ActivityLogController countByDateRange Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to count activity logs due to a server error.'], 500);
        }
    }

    /** Bulk Delete */
    public function bulkDelete(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAdminAccess($authUser);

            $validated = $request->validate([
                'start_date' => 'required|date',
                'end_date' => 'required|date|after_or_equal:start_date',
            ]);

            $startDate = Carbon::parse($validated['start_date'])->startOfDay();
            $endDate = Carbon::parse($validated['end_date'])->endOfDay();

            $deletedCount = $this->chunkedSoftDelete(
                ActivityLog::whereBetween('created_at', [$startDate, $endDate])
            );

            if ($deletedCount === 0) {
                return response()->json([
                    'message' => 'No activity logs found within the selected date range.',
                ], 422);
            }

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'bulk_delete',
                'description' => "Bulk deleted {$deletedCount} activity log(s): {$validated['start_date']} to {$validated['end_date']}",
                'ip_address' => $request->ip(),
            ]);

            app(SidebarIndicatorService::class)->broadcastAdmin();

            return response()->json([
                'message' => "Successfully deleted {$deletedCount} activity log(s) from {$validated['start_date']} to {$validated['end_date']}.",
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('ActivityLogController bulkDelete Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Unable to process bulk deletion due to a server error. Please try again.'], 500);
        }
    }

    /** Prune Old Activity Logs (>= 30 Days, Soft Delete to Recycle Bin) */
    public function prune(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAdminAccess($authUser);

            $cutoffDate = now()->subDays(self::RETENTION_DAYS);

            $deletedCount = $this->chunkedSoftDelete(
                ActivityLog::where('created_at', '<=', $cutoffDate)
            );

            if ($deletedCount === 0) {
                return response()->json([
                    'message' => 'No activity logs older than '.self::RETENTION_DAYS.' days to prune.',
                    'pruned_count' => 0,
                ]);
            }

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'bulk_delete',
                'description' => "Pruned {$deletedCount} activity log(s) older than ".self::RETENTION_DAYS.' days',
                'ip_address' => $request->ip(),
            ]);

            app(SidebarIndicatorService::class)->broadcastAdmin();

            return response()->json([
                'message' => "Successfully pruned {$deletedCount} activity log(s) older than ".self::RETENTION_DAYS.' days.',
                'pruned_count' => $deletedCount,
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('ActivityLogController prune Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Unable to prune old activity logs due to a server error.'], 500);
        }
    }
}
