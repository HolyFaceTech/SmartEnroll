<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Backup;
use App\Services\Backup\BackupService;
use App\Services\Sidebar\SidebarIndicatorService;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class BackupController extends Controller
{
    private const DEFAULT_KEEP_LATEST = 5;

    public function __construct(
        private readonly BackupService $backupService,
    ) {}

    /** Security Role: Admin Only */
    private function checkAccess($authUser)
    {
        if ($authUser->role !== 'admin') {
            abort(403, 'Unauthorized Access. You do not have permission to manage System Backups.');
        }
    }

    /** DataTable + Summary */
    public function index(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $query = Backup::with(['user:id,first_name,middle_name,last_name,suffix,email']);

            if ($request->filled('type') && in_array($request->input('type'), ['full', 'database', 'files'], true)) {
                $query->where('type', $request->input('type'));
            }

            if ($request->filled('search')) {
                $search = trim($request->input('search'));

                $query->where(function ($q) use ($search) {
                    $q->where('filename', 'like', "%{$search}%")
                        ->orWhere('type', 'like', "%{$search}%")
                        ->orWhere('notes', 'like', "%{$search}%")
                        ->orWhere('created_at', 'like', "%{$search}%");
                });
            }

            $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
            $backups = $query->latest()->paginate($perPage);

            $typeCounts = Backup::selectRaw('type, COUNT(*) as total')
                ->groupBy('type')
                ->pluck('total', 'type');

            $latestBackup = Backup::with(['user:id,first_name,middle_name,last_name,suffix,email'])
                ->latest()
                ->first();

            $totalBackups = (int) $typeCounts->sum();

            $summary = [
                'total_backups' => $totalBackups,
                'prunable_count' => max(0, $totalBackups - self::DEFAULT_KEEP_LATEST),
                'full_count' => (int) ($typeCounts['full'] ?? 0),
                'database_count' => (int) ($typeCounts['database'] ?? 0),
                'files_count' => (int) ($typeCounts['files'] ?? 0),
                'total_size_bytes' => (int) Backup::sum('size_bytes'),
                'last_backup_at' => $latestBackup?->created_at,
                'latest_backup' => $latestBackup,
            ];

            return response()->json(array_merge($backups->toArray(), [
                'summary' => $summary,
            ]));

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('BackupController index Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load backups. Please check your connection and try again.'], 500);
        }
    }

    /** Create On-Demand Backup */
    public function store(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $validated = $request->validate([
                'type' => 'required|string|in:full,database,files',
                'notes' => 'required|string|max:150',
            ], [
                'notes.required' => 'Please provide a label or note for this backup.',
            ]);

            $notes = trim($validated['notes']);

            $triggeredBy = trim((string) ($authUser->full_name ?? '')) ?: ($authUser->email ?? 'Admin');
            if ($triggeredBy === '') {
                $triggeredBy = $authUser->email ?? 'Admin';
            }

            $backup = $this->backupService->create(
                $validated['type'],
                $notes,
                $authUser->id,
                $triggeredBy
            );

            $typeLabel = strtoupper($backup->type);

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'create',
                'description' => "Created {$typeLabel} system backup: {$backup->filename} ({$backup->formatted_size})",
                'ip_address' => $request->ip(),
            ]);

            app(SidebarIndicatorService::class)->broadcastAdmin();

            return response()->json([
                'message' => 'System backup successfully created!',
                'backup' => $backup->load('user:id,first_name,middle_name,last_name,suffix,email'),
            ], 201);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('BackupController store Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Unable to create system backup due to a server error. Please try again later.'], 500);
        }
    }

    /** Single Backup Details */
    public function show($id)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $backup = Backup::with(['user:id,first_name,middle_name,last_name,suffix,email'])->find($id);

            if (! $backup) {
                return response()->json(['message' => 'Backup record not found.'], 404);
            }

            return response()->json($backup);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('BackupController show Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load backup details.'], 500);
        }
    }

    /** Generate Temporary Signed Download URL */
    public function generateDownloadUrl(Request $request, $id)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $backup = Backup::find($id);

            if (! $backup) {
                return response()->json(['message' => 'Download Failed: Backup record not found.'], 404);
            }

            if (! Storage::disk($backup->disk)->exists($backup->path)) {
                return response()->json(['message' => 'Download Failed: Backup archive file is missing from server storage.'], 404);
            }

            $signedUrl = URL::temporarySignedRoute(
                'backups.download',
                now()->addMinutes(5),
                ['backup' => $backup->id]
            );

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'download',
                'description' => "Downloaded system backup: {$backup->filename}",
                'ip_address' => $request->ip(),
            ]);

            return response()->json([
                'url' => $signedUrl,
                'filename' => $backup->filename,
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('BackupController generateDownloadUrl Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Unable to generate download link. Please try again.'], 500);
        }
    }

    /** Stream Backup Archive (Signed Route) */
    public function download($id)
    {
        $backup = Backup::find($id);

        if (! $backup || ! Storage::disk($backup->disk)->exists($backup->path)) {
            abort(404, 'Backup archive not found.');
        }

        return Storage::disk($backup->disk)->download(
            $backup->path,
            $backup->filename,
            ['Content-Type' => 'application/zip']
        );
    }

    /** Single Delete */
    public function destroy($id)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $backup = Backup::find($id);

            if (! $backup) {
                return response()->json(['message' => 'Deletion Failed: Backup not found or was already removed.'], 404);
            }

            $filename = $backup->filename;
            $this->backupService->delete($backup);

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'delete',
                'description' => "Deleted system backup: {$filename}",
                'ip_address' => request()->ip(),
            ]);

            app(SidebarIndicatorService::class)->broadcastAdmin();

            return response()->json(['message' => 'System backup has been successfully deleted.']);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('BackupController destroy Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'An error occurred while deleting the backup.'], 500);
        }
    }

    /** Bulk Delete */
    public function bulkDelete(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $request->validate([
                'ids' => 'required|array|max:50',
                'ids.*' => 'exists:backups,id',
            ], [
                'ids.max' => 'You can only delete up to 50 backups at a single time.',
            ]);

            $deletedCount = $this->backupService->bulkDelete($request->ids);

            if ($deletedCount === 0) {
                return response()->json(['message' => 'No backups were deleted.'], 404);
            }

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'bulk_delete',
                'description' => "Bulk deleted {$deletedCount} system backup(s)",
                'ip_address' => $request->ip(),
            ]);

            app(SidebarIndicatorService::class)->broadcastAdmin();

            return response()->json(['message' => "Successfully deleted {$deletedCount} selected backup(s)."]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('BackupController bulkDelete Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Unable to process bulk deletion due to a server error. Please try again.'], 500);
        }
    }

    /** Prune Older Backups (Keep Latest N) */
    public function prune(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $validated = $request->validate([
                'keep_latest' => 'nullable|integer|min:1|max:50',
            ]);

            $keepLatest = (int) ($validated['keep_latest'] ?? 5);
            $deletedCount = $this->backupService->prune($keepLatest);

            if ($deletedCount === 0) {
                return response()->json(['message' => "No older backups to prune (currently within the latest {$keepLatest})."]);
            }

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'bulk_delete',
                'description' => "Pruned {$deletedCount} older system backup(s), keeping the latest {$keepLatest}",
                'ip_address' => $request->ip(),
            ]);

            app(SidebarIndicatorService::class)->broadcastAdmin();

            return response()->json(['message' => "Successfully pruned {$deletedCount} older backup(s)."]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('BackupController prune Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Unable to prune backups due to a server error. Please try again.'], 500);
        }
    }
}
