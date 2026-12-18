<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Request as SystemRequest;
use App\Models\Section;
use App\Models\Status;
use App\Models\Strand;
use App\Models\Student;
use App\Models\StudentRequirement;
use App\Models\Subject;
use App\Models\User;
use App\Services\Sidebar\SidebarIndicatorService;
use Carbon\Carbon;
use Exception;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class RecycleBinController extends Controller
{
    private const RETENTION_DAYS = 30;

    /** Security Role (View & Restore) - Admin, Head, Staff */
    private function checkRestoreAccess($authUser): void
    {
        if (! in_array($authUser->role, ['admin', 'head', 'staff'], true)) {
            abort(403, 'Unauthorized Access. You do not have permission to view or restore trashed items.');
        }
    }

    /** Security Role (Force Delete & Prune Old) - Admin, Head ONLY */
    private function checkForceDeleteAccess($authUser): void
    {
        if (! in_array($authUser->role, ['admin', 'head'], true)) {
            abort(403, 'Unauthorized Access. Only Administrators and Heads can permanently delete records.');
        }
    }

    /** Allowed Recycle Bin Types per Role */
    private function getAllowedTypes($authUser): array
    {
        $allowedTypes = ['students', 'users', 'sections', 'strands', 'subjects', 'requests'];

        if ($authUser->role === 'admin') {
            $allowedTypes[] = 'statuses';
            $allowedTypes[] = 'activity_logs';
        }

        return $allowedTypes;
    }

    /** Base Trashed Query with Strict Role Scope */
    private function buildBaseTrashedQuery(string $type, $authUser, bool $withRelations = false): ?Builder
    {
        $query = match ($type) {
            'users' => User::onlyTrashed(),
            'students' => $withRelations
                ? Student::onlyTrashed()->with([
                    'academic.strand' => fn ($q) => $q->withTrashed(),
                    'academic.section' => fn ($q) => $q->withTrashed(),
                ])
                : Student::onlyTrashed(),
            'strands' => Strand::onlyTrashed(),
            'sections' => $withRelations
                ? Section::onlyTrashed()->with(['strand' => fn ($q) => $q->withTrashed()])
                : Section::onlyTrashed(),
            'subjects' => $withRelations
                ? Subject::onlyTrashed()->with(['strand' => fn ($q) => $q->withTrashed()])
                : Subject::onlyTrashed(),
            'statuses' => Status::onlyTrashed(),
            'requests' => $withRelations
                ? SystemRequest::onlyTrashed()->with([
                    'student' => fn ($q) => $q->withTrashed(),
                    'user' => fn ($q) => $q->withTrashed(),
                ])
                : SystemRequest::onlyTrashed(),
            'activity_logs' => $withRelations
                ? ActivityLog::onlyTrashed()->with([
                    'user:id,first_name,middle_name,last_name,suffix,email,role,deleted_at',
                ])
                : ActivityLog::onlyTrashed(),
            default => null,
        };

        if (! $query) {
            return null;
        }

        // Rule 3: Head/Staff cannot see or act on deleted Admin accounts
        if ($type === 'users' && $authUser->role !== 'admin') {
            $query->whereIn('role', ['head', 'staff']);
        }

        return $query;
    }

    /** Global Summary Metadata (Independent of Category/Search Filter, Scoped by Role) */
    private function buildSummary($authUser, array $allowedTypes, Carbon $cutoffDate): array
    {
        $totalTrashed = 0;
        $prunableCount = 0;

        foreach ($allowedTypes as $type) {
            $baseQuery = $this->buildBaseTrashedQuery($type, $authUser);

            if (! $baseQuery) {
                continue;
            }

            $totalTrashed += (clone $baseQuery)->count();
            $prunableCount += (clone $baseQuery)->where('deleted_at', '<=', $cutoffDate)->count();
        }

        return [
            'retention_days' => self::RETENTION_DAYS,
            'total_trashed' => $totalTrashed,
            'prunable_count' => $prunableCount,
            'cutoff_date' => $cutoffDate->toIso8601String(),
        ];
    }

    /** Get Trashed Data (Server-side Paginated, Searchable, Role-Filtered + Retention Summary) */
    public function index(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkRestoreAccess($authUser);

            $allowedTypes = $this->getAllowedTypes($authUser);

            $requestedType = (string) $request->query('type', 'all');
            $searchTerm = trim((string) $request->query('search', ''));
            $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
            $page = max((int) $request->input('page', 1), 1);

            if ($requestedType !== 'all' && ! in_array($requestedType, $allowedTypes, true)) {
                return response()->json(['message' => 'Invalid or unauthorized type access.'], 403);
            }

            $now = now();
            $cutoffDate = $now->copy()->subDays(self::RETENTION_DAYS);
            $formatItem = static function ($item, string $category) use ($now, $cutoffDate) {
                $item->item_category = $category;
                $item->days_in_trash = $item->deleted_at
                    ? max(0, (int) floor($item->deleted_at->diffInDays($now)))
                    : 0;
                $item->is_prunable = $item->deleted_at
                    ? $item->deleted_at->lte($cutoffDate)
                    : false;

                if ($category === 'activity_logs') {
                    $item->user_full_name = $item->user?->full_name ?? 'Deleted User';
                }

                return $item;
            };

            $applySearch = static function ($query, string $t) use ($searchTerm): void {
                if ($searchTerm === '') {
                    return;
                }

                $like = '%'.$searchTerm.'%';

                $query->where(function ($q) use ($like, $t) {
                    if ($t === 'users' || $t === 'students') {
                        $q->where('first_name', 'LIKE', $like)
                            ->orWhere('last_name', 'LIKE', $like)
                            ->orWhere('middle_name', 'LIKE', $like)
                            ->orWhere('email', 'LIKE', $like);

                        if ($t === 'students') {
                            $q->orWhere('lrn', 'LIKE', $like)
                                ->orWhere('student_number', 'LIKE', $like);
                        }
                    } elseif ($t === 'sections') {
                        $q->where('name', 'LIKE', $like);
                    } elseif ($t === 'statuses') {
                        $q->where('name', 'LIKE', $like)
                            ->orWhere('description', 'LIKE', $like);
                    } elseif ($t === 'requests') {
                        $q->where('type', 'LIKE', $like)
                            ->orWhere('purpose', 'LIKE', $like);
                    } elseif ($t === 'activity_logs') {
                        $q->where('action', 'LIKE', $like)
                            ->orWhere('description', 'LIKE', $like)
                            ->orWhere('ip_address', 'LIKE', $like)
                            ->orWhereHas('user', function ($uq) use ($like) {
                                $uq->withTrashed()->where(function ($sub) use ($like) {
                                    $sub->where('first_name', 'LIKE', $like)
                                        ->orWhere('last_name', 'LIKE', $like)
                                        ->orWhere('email', 'LIKE', $like);
                                });
                            });
                    } else {
                        $q->where('code', 'LIKE', $like)
                            ->orWhere('description', 'LIKE', $like);
                    }
                });
            };

            if ($requestedType !== 'all') {
                $query = $this->buildBaseTrashedQuery($requestedType, $authUser, true);
                $applySearch($query, $requestedType);

                $paginated = $query->orderByDesc('deleted_at')->paginate($perPage, ['*'], 'page', $page);
                $paginated->setCollection(
                    $paginated->getCollection()->map(fn ($item) => $formatItem($item, $requestedType))
                );
            } else {
                $allItems = collect();
                $totalCount = 0;
                $fetchWindow = $page * $perPage;

                foreach ($allowedTypes as $t) {
                    $query = $this->buildBaseTrashedQuery($t, $authUser, true);

                    if (! $query) {
                        continue;
                    }

                    $applySearch($query, $t);

                    $totalCount += (clone $query)->count();

                    $results = $query->orderByDesc('deleted_at')
                        ->limit($fetchWindow)
                        ->get()
                        ->map(fn ($item) => $formatItem($item, $t));

                    $allItems = $allItems->concat($results);
                }

                $allItems = $allItems->sortByDesc('deleted_at')->values();

                $paginated = new LengthAwarePaginator(
                    $allItems->slice(($page - 1) * $perPage, $perPage)->values(),
                    $totalCount,
                    $perPage,
                    $page,
                    ['path' => $request->url(), 'query' => $request->query()]
                );
            }

            $summary = $this->buildSummary($authUser, $allowedTypes, $cutoffDate);

            return response()->json(array_merge($paginated->toArray(), [
                'summary' => $summary,
            ]));

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('RecycleBinController index Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load recycle bin records.'], 500);
        }
    }

    /** Restore Data (Bulk, Mixed Types, max 50) */
    public function restore(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkRestoreAccess($authUser);

            $allowedTypes = $this->getAllowedTypes($authUser);

            $request->validate([
                'selections' => 'required|array|min:1|max:50',
                'selections.*.id' => [
                    'required',
                    function ($attribute, $value, $fail) {
                        if (! is_int($value) && (! is_string($value) || trim($value) === '')) {
                            $fail('The selected item ID format is invalid.');
                        }
                    },
                ],
                'selections.*.type' => 'required|string',
            ], [
                'selections.max' => 'You can only restore up to 50 items at a single time.',
            ]);

            $groupedSelections = collect($request->selections)->groupBy('type');
            $totalRestored = 0;
            $logMessages = [];
            $demoteOrphanMsg = '';
            $shouldForgetStrandsCache = false;

            DB::transaction(function () use (
                $groupedSelections,
                $allowedTypes,
                $authUser,
                &$totalRestored,
                &$logMessages,
                &$demoteOrphanMsg,
                &$shouldForgetStrandsCache
            ) {
                foreach ($groupedSelections as $type => $items) {
                    if (! in_array($type, $allowedTypes, true)) {
                        abort(403, 'You do not have permission to restore this item category.');
                    }

                    $ids = $items->pluck('id')->map(fn ($id) => (string) $id)->unique()->values()->toArray();

                    if ($type === 'users' && $authUser->role !== 'admin') {
                        if (User::onlyTrashed()->whereIn('id', $ids)->where('role', 'admin')->exists()) {
                            abort(403, 'You do not have permission to restore admin records.');
                        }
                    }

                    if ($type === 'students') {
                        $result = $this->restoreStudents($ids);
                        if ($result['restored'] > 0) {
                            $totalRestored += $result['restored'];
                            if (! empty($result['log_message'])) {
                                $logMessages[] = $result['log_message'];
                            }
                            if (! empty($result['note'])) {
                                $demoteOrphanMsg = $result['note'];
                            }
                        }
                    } else {
                        $model = $this->getModelByType($type);
                        $restored = (int) $model::onlyTrashed()->whereIn('id', $ids)->restore();

                        if ($restored > 0) {
                            $totalRestored += $restored;
                            $logMessages[] = "{$restored} {$type}";

                            if ($type === 'strands') {
                                $shouldForgetStrandsCache = true;
                            }
                        }
                    }
                }
            });

            if ($totalRestored === 0) {
                return response()->json(['message' => 'No matching trashed items were found to restore.'], 404);
            }

            if ($shouldForgetStrandsCache) {
                Cache::forget('public_strands');
            }

            $finalLog = implode(' | ', $logMessages);
            $this->logActivity($authUser->id, 'restore', "Restored from recycle bin: {$finalLog}", $request->ip());

            $indicatorService = app(SidebarIndicatorService::class);
            $indicatorService->broadcastAdmin();
            if ($groupedSelections->has('requests') || $groupedSelections->has('students')) {
                $indicatorService->broadcastRegistrar();
            }

            $returnMsg = "Successfully restored {$totalRestored} item(s). ".$demoteOrphanMsg;

            return response()->json(['message' => trim($returnMsg)]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('RecycleBinController restore Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to execute bulk restore.'], 500);
        }
    }

    /** Permanent Delete (Bulk, Mixed Types, max 50) */
    public function forceDelete(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkForceDeleteAccess($authUser);

            $allowedTypes = $this->getAllowedTypes($authUser);

            $request->validate([
                'selections' => 'required|array|min:1|max:50',
                'selections.*.id' => [
                    'required',
                    function ($attribute, $value, $fail) {
                        if (! is_int($value) && (! is_string($value) || trim($value) === '')) {
                            $fail('The selected item ID format is invalid.');
                        }
                    },
                ],
                'selections.*.type' => 'required|string',
            ], [
                'selections.max' => 'You can only permanently delete up to 50 items at a single time.',
            ]);

            $groupedSelections = collect($request->selections)->groupBy('type');
            $totalDeleted = 0;
            $logMessages = [];
            $studentLrnsToCleanup = [];
            $shouldForgetStrandsCache = false;

            DB::transaction(function () use (
                $groupedSelections,
                $allowedTypes,
                $authUser,
                &$totalDeleted,
                &$logMessages,
                &$studentLrnsToCleanup,
                &$shouldForgetStrandsCache
            ) {
                foreach ($groupedSelections as $type => $items) {
                    if (! in_array($type, $allowedTypes, true)) {
                        abort(403, 'You do not have permission to permanently delete this item category.');
                    }

                    $ids = $items->pluck('id')->map(fn ($id) => (string) $id)->unique()->values()->toArray();

                    if ($type === 'users' && $authUser->role !== 'admin') {
                        if (User::onlyTrashed()->whereIn('id', $ids)->where('role', 'admin')->exists()) {
                            abort(403, 'You do not have permission to delete admin records.');
                        }
                    }

                    if ($type === 'students') {
                        $students = Student::onlyTrashed()->whereIn('id', $ids)->get(['id', 'lrn']);
                        if ($students->isNotEmpty()) {
                            $studentLrnsToCleanup = array_merge(
                                $studentLrnsToCleanup,
                                $students->pluck('lrn')->filter()->toArray()
                            );
                            $deleted = (int) Student::onlyTrashed()
                                ->whereIn('id', $students->pluck('id'))
                                ->forceDelete();

                            if ($deleted > 0) {
                                $totalDeleted += $deleted;
                                $logMessages[] = "{$deleted} students";
                            }
                        }
                    } else {
                        $model = $this->getModelByType($type);
                        $deleted = (int) $model::onlyTrashed()->whereIn('id', $ids)->forceDelete();

                        if ($deleted > 0) {
                            $totalDeleted += $deleted;
                            $logMessages[] = "{$deleted} {$type}";

                            if ($type === 'strands') {
                                $shouldForgetStrandsCache = true;
                            }
                        }
                    }
                }
            });

            if ($totalDeleted === 0) {
                return response()->json(['message' => 'No matching trashed items were found to permanently delete.'], 404);
            }

            $this->deleteStudentDirectories($studentLrnsToCleanup);

            if ($shouldForgetStrandsCache) {
                Cache::forget('public_strands');
            }

            $finalLog = implode(' | ', $logMessages);
            $this->logActivity($authUser->id, 'force_delete', "Permanently deleted from recycle bin: {$finalLog}", $request->ip());

            app(SidebarIndicatorService::class)->broadcastAdmin();

            return response()->json(['message' => "Permanently deleted {$totalDeleted} item(s)."]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('RecycleBinController forceDelete Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to execute permanent delete.'], 500);
        }
    }

    /** Prune Old Trashed Items (>= 30 Days, Global across Allowed Modules) - Admin & Head ONLY */
    public function prune(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkForceDeleteAccess($authUser);

            $allowedTypes = $this->getAllowedTypes($authUser);
            $cutoffDate = now()->subDays(self::RETENTION_DAYS);

            $totalDeleted = 0;
            $logMessages = [];
            $studentLrnsToCleanup = [];
            $shouldForgetStrandsCache = false;

            DB::transaction(function () use (
                $allowedTypes,
                $authUser,
                $cutoffDate,
                &$totalDeleted,
                &$logMessages,
                &$studentLrnsToCleanup,
                &$shouldForgetStrandsCache
            ) {
                foreach ($allowedTypes as $type) {
                    $query = $this->buildBaseTrashedQuery($type, $authUser);

                    if (! $query) {
                        continue;
                    }

                    $query->where('deleted_at', '<=', $cutoffDate);

                    if ($type === 'students') {
                        $students = $query->get(['id', 'lrn']);

                        if ($students->isNotEmpty()) {
                            $studentLrnsToCleanup = array_merge(
                                $studentLrnsToCleanup,
                                $students->pluck('lrn')->filter()->toArray()
                            );

                            $deleted = (int) Student::onlyTrashed()
                                ->whereIn('id', $students->pluck('id'))
                                ->forceDelete();

                            if ($deleted > 0) {
                                $totalDeleted += $deleted;
                                $logMessages[] = "{$deleted} students";
                            }
                        }
                    } else {
                        $deleted = (int) $query->forceDelete();

                        if ($deleted > 0) {
                            $totalDeleted += $deleted;
                            $logMessages[] = "{$deleted} {$type}";

                            if ($type === 'strands') {
                                $shouldForgetStrandsCache = true;
                            }
                        }
                    }
                }
            });

            if ($totalDeleted === 0) {
                return response()->json([
                    'message' => 'No trashed items older than '.self::RETENTION_DAYS.' days to prune.',
                    'pruned_count' => 0,
                ]);
            }

            $this->deleteStudentDirectories($studentLrnsToCleanup);

            if ($shouldForgetStrandsCache) {
                Cache::forget('public_strands');
            }

            $finalLog = implode(' | ', $logMessages);
            $this->logActivity(
                $authUser->id,
                'force_delete',
                "Pruned {$totalDeleted} recycle bin item(s) older than ".self::RETENTION_DAYS." days: {$finalLog}",
                $request->ip()
            );

            app(SidebarIndicatorService::class)->broadcastAdmin();

            return response()->json([
                'message' => "Successfully pruned {$totalDeleted} item(s) older than ".self::RETENTION_DAYS.' days.',
                'pruned_count' => $totalDeleted,
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('RecycleBinController prune Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Unable to prune old recycle bin items due to a server error.'], 500);
        }
    }

    /** Private Helpers */
    private function restoreStudents(array $ids): array
    {
        $students = Student::onlyTrashed()->with('academic')->whereIn('id', $ids)->get();
        $restoredCount = 0;
        $demotedCount = 0;
        $orphanSectionCount = 0;
        $orphanStrandCount = 0;

        $strandIds = $students->pluck('academic.strand_id')->filter()->unique();
        $sectionIds = $students->pluck('academic.section_id')->filter()->unique();

        $activeStrandIds = Strand::whereIn('id', $strandIds)->pluck('id')->flip();

        $activeSections = Section::whereIn('id', $sectionIds)
            ->lockForUpdate()
            ->withCount(['students as enrolled_count' => function ($query) {
                $query->where('status', 'enrolled');
            }])
            ->get()
            ->keyBy('id');

        foreach ($students as $student) {
            $student->restore();
            $restoredCount++;

            $academic = $student->academic;

            if (! $academic) {
                continue;
            }

            // Check if assigned strand is deleted/trashed
            if ($academic->strand_id && ! $activeStrandIds->has($academic->strand_id)) {
                $student->update(['status' => 'pending']);
                $academic->update([
                    'strand_id' => null,
                    'section_id' => null,
                ]);
                $orphanStrandCount++;

                continue;
            }

            // Check if assigned section is deleted/trashed or full
            if ($academic->section_id) {
                $section = $activeSections->get($academic->section_id);

                if (! $section) {
                    $student->update(['status' => 'pending']);
                    $academic->update(['section_id' => null]);
                    $orphanSectionCount++;
                } elseif ($student->status === 'enrolled') {
                    if ($section->enrolled_count >= $section->capacity) {
                        $student->update(['status' => 'pending']);
                        $demotedCount++;
                    } else {
                        $section->enrolled_count++;
                    }
                }
            }
        }

        $notes = [];
        if ($demotedCount > 0) {
            $notes[] = "{$demotedCount} student(s) set to PENDING (section full).";
        }
        if ($orphanSectionCount > 0) {
            $notes[] = "{$orphanSectionCount} student(s) set to PENDING (section deleted).";
        }
        if ($orphanStrandCount > 0) {
            $notes[] = "{$orphanStrandCount} student(s) set to PENDING (strand deleted).";
        }

        return [
            'restored' => $restoredCount,
            'note' => ! empty($notes) ? 'Note: '.implode(' ', $notes) : '',
            'log_message' => "{$restoredCount} student(s) (Demoted: {$demotedCount}, Orphaned Section: {$orphanSectionCount}, Orphaned Strand: {$orphanStrandCount})",
        ];
    }

    /** Safely Delete Physical Upload Folders of Permanently Deleted Students */
    private function deleteStudentDirectories(array $lrns): void
    {
        foreach (array_unique($lrns) as $lrn) {
            $folderName = trim((string) $lrn);

            if (
                $folderName === '' ||
                $folderName === '.' ||
                $folderName === '..' ||
                str_contains($folderName, '/') ||
                str_contains($folderName, '\\')
            ) {
                continue;
            }

            $relativePath = "students/{$folderName}";

            try {
                if (Storage::disk(StudentRequirement::STORAGE_DISK)->directoryExists($relativePath)) {
                    Storage::disk(StudentRequirement::STORAGE_DISK)->deleteDirectory($relativePath);
                }
            } catch (Exception $e) {
                Log::warning("RecycleBinController failed to delete student folder ({$relativePath}): ".$e->getMessage());
            }
        }
    }

    private function getModelByType(string $type): string
    {
        return match ($type) {
            'users' => User::class,
            'students' => Student::class,
            'strands' => Strand::class,
            'sections' => Section::class,
            'subjects' => Subject::class,
            'statuses' => Status::class,
            'requests' => SystemRequest::class,
            'activity_logs' => ActivityLog::class,
            default => throw new Exception('Invalid Model Type'),
        };
    }

    private function logActivity($userId, string $action, string $description, ?string $ip): void
    {
        try {
            ActivityLog::create([
                'user_id' => $userId,
                'action' => strtolower($action),
                'description' => $description,
                'ip_address' => $ip,
            ]);
        } catch (Exception $e) {
            Log::error('Failed to log recycle bin activity: '.$e->getMessage());
        }
    }
}
