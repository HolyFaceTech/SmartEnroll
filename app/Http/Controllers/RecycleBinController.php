<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Request as SystemRequest;
use App\Models\Section;
use App\Models\Status;
use App\Models\Strand;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class RecycleBinController extends Controller
{
    /** Security Role (View & Restore) - Admin, Head, Staff */
    private function checkRestoreAccess($authUser)
    {
        if (! in_array($authUser->role, ['admin', 'head', 'staff'])) {
            abort(403, 'Unauthorized Access. You do not have permission to view or restore trashed items.');
        }
    }

    /** Security Role (Force Delete) - Admin, Head ONLY */
    private function checkForceDeleteAccess($authUser)
    {
        if (! in_array($authUser->role, ['admin', 'head'])) {
            abort(403, 'Unauthorized Access. Only Administrators and Heads can permanently delete records.');
        }
    }

    /** Allowed Recycle Bin Types per Role */
    private function getAllowedTypes($authUser): array
    {
        $allowedTypes = ['students', 'users', 'sections', 'strands', 'subjects', 'requests'];

        if ($authUser->role === 'admin') {
            $allowedTypes[] = 'statuses';
        }

        return $allowedTypes;
    }

    /** GET TRASHED ITEMS (Server-side Paginated, Searchable, & Role-Filtered) */
    public function index(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkRestoreAccess($authUser);

            $allowedTypes = $this->getAllowedTypes($authUser);

            $requestedType = $request->query('type', 'all');
            $searchTerm = trim((string) $request->query('search', ''));
            $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
            $page = max((int) $request->input('page', 1), 1);

            if ($requestedType !== 'all' && ! in_array($requestedType, $allowedTypes, true)) {
                return response()->json(['message' => 'Invalid or unauthorized type access.'], 403);
            }

            $typesToFetch = $requestedType === 'all' ? $allowedTypes : [$requestedType];
            $allItems = collect();

            foreach ($typesToFetch as $t) {
                $query = match ($t) {
                    'users' => User::onlyTrashed(),
                    'students' => Student::onlyTrashed()->with('academic'),
                    'strands' => Strand::onlyTrashed(),
                    'sections' => Section::onlyTrashed()->with('strand'),
                    'subjects' => Subject::onlyTrashed()->with('strand'),
                    'statuses' => Status::onlyTrashed(),
                    'requests' => SystemRequest::onlyTrashed()->with(['student', 'user']),
                    default => null,
                };

                if (! $query) {
                    continue;
                }

                // Itago ang deleted Admin accounts kung Head o Staff ang tumitingin
                if ($t === 'users' && $authUser->role !== 'admin') {
                    $query->whereIn('role', ['head', 'staff']);
                }

                if ($searchTerm !== '') {
                    $query->where(function ($q) use ($searchTerm, $t) {
                        if ($t === 'users' || $t === 'students') {
                            $q->where('first_name', 'LIKE', '%'.$searchTerm.'%')
                                ->orWhere('last_name', 'LIKE', '%'.$searchTerm.'%');
                            if ($t === 'students') {
                                $q->orWhere('lrn', 'LIKE', '%'.$searchTerm.'%');
                            }
                        } elseif ($t === 'sections') {
                            $q->where('name', 'LIKE', '%'.$searchTerm.'%');
                        } elseif ($t === 'statuses') {
                            $q->where('name', 'LIKE', '%'.$searchTerm.'%')
                                ->orWhere('description', 'LIKE', '%'.$searchTerm.'%');
                        } elseif ($t === 'requests') {
                            $q->where('type', 'LIKE', '%'.$searchTerm.'%')
                                ->orWhere('purpose', 'LIKE', '%'.$searchTerm.'%');
                        } else {
                            $q->where('code', 'LIKE', '%'.$searchTerm.'%')
                                ->orWhere('description', 'LIKE', '%'.$searchTerm.'%');
                        }
                    });
                }

                // Inject item_category para alam ng frontend kung anong type ang bawat item
                $results = $query->get()->map(function ($item) use ($t) {
                    $item->item_category = $t;

                    return $item;
                });

                $allItems = $allItems->concat($results);
            }

            // Pag-isahin at i-sort lahat base sa date deleted
            $allItems = $allItems->sortByDesc('deleted_at')->values();

            // Manual Pagination
            $paginated = new LengthAwarePaginator(
                $allItems->slice(($page - 1) * $perPage, $perPage)->values(),
                $allItems->count(),
                $perPage,
                $page,
                ['path' => $request->url(), 'query' => $request->query()]
            );

            return response()->json($paginated);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('RecycleBinController index Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load recycle bin records.'], 500);
        }
    }

    /** RESTORE (Bulk, Mixed Types, max 50) */
    public function restore(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkRestoreAccess($authUser);

            $allowedTypes = $this->getAllowedTypes($authUser);

            $request->validate([
                'selections' => 'required|array|max:50',
                'selections.*.id' => 'required|string',
                'selections.*.type' => 'required|string',
            ], [
                'selections.max' => 'You can only restore up to 50 items at a single time.',
            ]);

            $groupedSelections = collect($request->selections)->groupBy('type');
            $totalRestored = 0;
            $logMessages = [];
            $demoteOrphanMsg = '';

            foreach ($groupedSelections as $type => $items) {
                if (! in_array($type, $allowedTypes, true)) {
                    abort(403, 'You do not have permission to restore this item category.');
                }

                $ids = $items->pluck('id')->toArray();
                $count = count($ids);

                if ($type === 'users' && $authUser->role !== 'admin') {
                    if (User::onlyTrashed()->whereIn('id', $ids)->where('role', 'admin')->exists()) {
                        abort(403, 'You do not have permission to restore admin records.');
                    }
                }

                if ($type === 'students') {
                    $result = $this->restoreStudents($ids);
                    $totalRestored += $result['restored'];
                    if (! empty($result['log_message'])) {
                        $logMessages[] = $result['log_message'];
                    }
                    if (! empty($result['note'])) {
                        $demoteOrphanMsg = $result['note'];
                    }
                } else {
                    $model = $this->getModelByType($type);
                    $model::onlyTrashed()->whereIn('id', $ids)->restore();
                    $totalRestored += $count;
                    $logMessages[] = "Restored {$count} {$type}";
                }
            }

            $finalLog = implode(' | ', $logMessages);
            $this->logActivity($authUser->id, 'RESTORE', $finalLog, $request->ip());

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

    /** PERMANENT DELETE (Bulk, Mixed Types, max 50) */
    public function forceDelete(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkForceDeleteAccess($authUser);

            $allowedTypes = $this->getAllowedTypes($authUser);

            $request->validate([
                'selections' => 'required|array|max:50',
                'selections.*.id' => 'required|string',
                'selections.*.type' => 'required|string',
            ], [
                'selections.max' => 'You can only permanently delete up to 50 items at a single time.',
            ]);

            $groupedSelections = collect($request->selections)->groupBy('type');
            $totalDeleted = 0;
            $logMessages = [];

            foreach ($groupedSelections as $type => $items) {
                if (! in_array($type, $allowedTypes, true)) {
                    abort(403, 'You do not have permission to permanently delete this item category.');
                }

                $ids = $items->pluck('id')->toArray();
                $count = count($ids);

                if ($type === 'users' && $authUser->role !== 'admin') {
                    if (User::onlyTrashed()->whereIn('id', $ids)->where('role', 'admin')->exists()) {
                        abort(403, 'You do not have permission to delete admin records.');
                    }
                }

                $model = $this->getModelByType($type);
                $model::onlyTrashed()->whereIn('id', $ids)->forceDelete();

                $totalDeleted += $count;
                $logMessages[] = "Permanently deleted {$count} {$type}";
            }

            $finalLog = implode(' | ', $logMessages);
            $this->logActivity($authUser->id, 'FORCE_DELETE', $finalLog, $request->ip());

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

    /** -------------------------------------------------------------
     *  PRIVATE HELPERS
     *  ------------------------------------------------------------- */
    private function restoreStudents(array $ids): array
    {
        $students = Student::onlyTrashed()->with('academic')->whereIn('id', $ids)->get();
        $restoredCount = 0;
        $demotedCount = 0;
        $orphanCount = 0;

        $sectionIds = $students->pluck('academic.section_id')->filter()->unique();

        $activeSections = Section::whereIn('id', $sectionIds)->withCount(['students as enrolled_count' => function ($query) {
            $query->where('status', 'enrolled');
        }])->get()->keyBy('id');

        foreach ($students as $student) {
            $student->restore();
            $restoredCount++;

            $academic = $student->academic;

            if ($academic && $academic->section_id) {
                $sectionId = $academic->section_id;
                $section = $activeSections->get($sectionId);

                if (! $section) {
                    $student->update(['status' => 'pending']);
                    $academic->update(['section_id' => null]);
                    $orphanCount++;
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

        $note = '';
        if ($demotedCount > 0 || $orphanCount > 0) {
            $note .= ' Note: ';
            if ($demotedCount > 0) {
                $note .= "{$demotedCount} student(s) set to PENDING (section full). ";
            }
            if ($orphanCount > 0) {
                $note .= "{$orphanCount} student(s) set to PENDING (section deleted).";
            }
        }

        return [
            'restored' => $restoredCount,
            'note' => trim($note),
            'log_message' => "Restored {$restoredCount} student(s). Demoted: {$demotedCount}, Orphaned: {$orphanCount}",
        ];
    }

    private function getModelByType(string $type)
    {
        return match ($type) {
            'users' => User::class,
            'students' => Student::class,
            'strands' => Strand::class,
            'sections' => Section::class,
            'subjects' => Subject::class,
            'statuses' => Status::class,
            'requests' => SystemRequest::class,
            default => throw new Exception('Invalid Model Type'),
        };
    }

    private function logActivity($userId, $action, $description, $ip)
    {
        try {
            ActivityLog::create([
                'user_id' => $userId,
                'action' => 'RECYCLE_BIN_'.$action,
                'description' => $description,
                'ip_address' => $ip,
            ]);
        } catch (Exception $e) {
            Log::error('Failed to log recycle bin activity: '.$e->getMessage());
        }
    }
}
