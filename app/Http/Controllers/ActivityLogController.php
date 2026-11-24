<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use Carbon\Carbon;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class ActivityLogController extends Controller
{
    /** Security Role (Read) - All Users */
    private function checkReadAccess($authUser)
    {
        if (! in_array($authUser->role, ['admin', 'head', 'staff'])) {
            abort(403, 'Unauthorized Access. You do not have permission to view activity logs.');
        }
    }

    /** Security Role (Export & Bulk Delete) - Admin ONLY */
    private function checkAdminAccess($authUser)
    {
        if ($authUser->role !== 'admin') {
            abort(403, 'Unauthorized Access. You do not have permission to manage activity logs.');
        }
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

    /** DataTable */
    public function index(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkReadAccess($authUser);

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

            $logs->through(function ($log) {
                $log->user_full_name = $log->user->full_name;
                $log->user_email = $log->user->email ?? 'N/A';

                return $log;
            });

            return response()->json($logs);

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

            $deletedCount = ActivityLog::whereBetween('created_at', [$startDate, $endDate])->delete();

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
}
