<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Student;
use App\Models\StudentRequirement;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use ZipArchive;

class KeepsController extends Controller
{
    /** Security Role */
    private function checkAccess($authUser)
    {
        if (! in_array($authUser->role, ['admin', 'head', 'staff'])) {
            abort(403, 'Unauthorized Access. You do not have permission to manage keeps.');
        }
    }

    /** Folders Grid */
    public function index(Request $request)
    {
        try {
            $this->checkAccess(Auth::user());

            $query = Student::with('requirement');

            if ($request->filled('search')) {
                $searchTerm = trim($request->input('search'));
                $like = '%'.$searchTerm.'%';

                $query->where(function ($q) use ($like) {
                    $q->where('first_name', 'LIKE', $like)
                        ->orWhere('last_name', 'LIKE', $like)
                        ->orWhere('middle_name', 'LIKE', $like)
                        ->orWhere('suffix', 'LIKE', $like)
                        ->orWhere('lrn', 'LIKE', $like)
                        ->orWhere('student_number', 'LIKE', $like)
                        ->orWhereRaw(
                            "CONCAT_WS(' ', first_name, NULLIF(middle_name, ''), last_name, NULLIF(suffix, '')) LIKE ?",
                            [$like]
                        )
                        ->orWhereRaw(
                            "CONCAT(first_name, ' ', last_name) LIKE ?",
                            [$like]
                        )
                        ->orWhereRaw(
                            "CONCAT(last_name, ', ', first_name) LIKE ?",
                            [$like]
                        )
                        ->orWhereRaw(
                            "CONCAT_WS(' ', last_name, first_name) LIKE ?",
                            [$like]
                        );
                });
            }

            // Pagination guardrail (1 to 100 entries only)
            $perPage = min(max((int) $request->input('per_page', 10), 1), 100);

            return response()->json($query->latest()->paginate($perPage));

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (\Throwable $e) {
            Log::error('KeepsController index Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load student folders.'], 500);
        }
    }

    /** Files Grid */
    public function show(Request $request, $id)
    {
        try {
            $this->checkAccess(Auth::user());
            $student = Student::with('requirement')->findOrFail($id);

            $files = [];
            $disk = Storage::disk(StudentRequirement::STORAGE_DISK);
            $searchTerm = $request->search ? strtolower($request->search) : null;

            if ($student->requirement) {
                foreach (StudentRequirement::FILE_COLUMNS as $col) {
                    if (! empty($student->requirement->$col)) {
                        $cleanPath = ltrim($student->requirement->$col, '/');

                        if ($disk->exists($cleanPath)) {
                            $category = strtoupper(str_replace('_', ' ', $col));
                            $name = basename($cleanPath);

                            if ($searchTerm) {
                                if (! str_contains(strtolower($category), $searchTerm) && ! str_contains(strtolower($name), $searchTerm)) {
                                    continue;
                                }
                            }

                            $files[] = [
                                'id' => $col,
                                'category' => $category,
                                'name' => $name,
                                'path' => $student->requirement->signedFileUrl($col),
                                'size' => $disk->size($cleanPath),
                                'extension' => pathinfo($cleanPath, PATHINFO_EXTENSION),
                            ];
                        }
                    }
                }
            }

            return response()->json([
                'student' => $student,
                'files' => $files,
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (ModelNotFoundException $e) {
            return response()->json(['message' => 'Student folder not found.'], 404);
        } catch (\Throwable $e) {
            Log::error('KeepsController show Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load folder files.'], 500);
        }
    }

    /** Download ZIP */
    public function downloadZip(Request $request, $id)
    {
        try {
            $this->checkAccess(Auth::user());
            $request->validate(['files' => 'required|array']);

            $student = Student::with('requirement')->findOrFail($id);
            $lrn = trim($student->lrn);

            $requestedFiles = $request->input('files', []);

            $zip = new ZipArchive;
            $zipFileName = $lrn.'_files_'.time().'.zip';
            $zipPath = storage_path('app/temp/'.$zipFileName);

            if (! File::isDirectory(storage_path('app/temp'))) {
                File::makeDirectory(storage_path('app/temp'), 0755, true, true);
            }

            if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) === true) {
                $zippedCount = 0;

                $disk = Storage::disk(StudentRequirement::STORAGE_DISK);

                if ($student->requirement) {
                    foreach ($requestedFiles as $col) {
                        if (in_array($col, StudentRequirement::FILE_COLUMNS, true) && ! empty($student->requirement->$col)) {
                            $cleanPath = ltrim($student->requirement->$col, '/');

                            if ($disk->exists($cleanPath)) {
                                $fullPath = $disk->path($cleanPath);
                                $cleanFileName = preg_replace('/^[0-9]+_/', '', basename($fullPath));
                                $zip->addFile($fullPath, $cleanFileName);
                                $zippedCount++;
                            }
                        }
                    }
                }
                $zip->close();

                if ($zippedCount === 0) {
                    if (file_exists($zipPath)) {
                        @unlink($zipPath);
                    }

                    return response()->json(['message' => 'No physical files found to ZIP.'], 404);
                }

                $studentName = trim("{$student->first_name} {$student->last_name}");

                ActivityLog::create([
                    'user_id' => Auth::id(),
                    'action' => 'export_zip',
                    'description' => "Exported ZIP ({$zippedCount} file(s)) for student: {$studentName} (LRN: {$lrn})",
                    'ip_address' => $request->ip(),
                ]);

                return response()->download($zipPath)->deleteFileAfterSend(true);
            }

            return response()->json(['message' => 'Failed to create ZIP file on the server.'], 500);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (ModelNotFoundException $e) {
            return response()->json(['message' => 'Student folder not found.'], 404);
        } catch (\Throwable $e) {
            Log::error('KeepsController downloadZip Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to generate ZIP archive due to a server error.'], 500);
        }
    }

    /** Delete File/s (Single & Bulk) */
    public function deleteFiles(Request $request, $id)
    {
        try {
            $this->checkAccess(Auth::user());
            $request->validate(['files' => 'required|array']);

            $student = Student::with('requirement')->findOrFail($id);
            $deletedCount = 0;
            $reqUpdate = [];

            $requestedFiles = $request->input('files', []);

            $disk = Storage::disk(StudentRequirement::STORAGE_DISK);

            if ($student->requirement) {
                foreach ($requestedFiles as $col) {
                    if (in_array($col, StudentRequirement::FILE_COLUMNS, true) && ! empty($student->requirement->$col)) {
                        $cleanPath = ltrim($student->requirement->$col, '/');

                        if ($disk->exists($cleanPath)) {
                            $disk->delete($cleanPath);
                        }

                        $reqUpdate[$col] = null;
                        $deletedCount++;
                    }
                }

                if (! empty($reqUpdate)) {
                    $student->requirement->update($reqUpdate);
                }
            }

            if ($deletedCount === 0) {
                return response()->json(['message' => 'No files were deleted. They might have been removed already.'], 404);
            }

            $studentName = trim("{$student->first_name} {$student->last_name}");
            $lrn = trim($student->lrn);

            ActivityLog::create([
                'user_id' => Auth::id(),
                'action' => $deletedCount > 1 ? 'bulk_delete' : 'delete',
                'description' => $deletedCount > 1
                    ? "Bulk deleted {$deletedCount} keep file(s) for student: {$studentName} (LRN: {$lrn})"
                    : "Deleted keep file for student: {$studentName} (LRN: {$lrn})",
                'ip_address' => $request->ip(),
            ]);

            return response()->json(['message' => "Successfully deleted {$deletedCount} file(s)."]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (ModelNotFoundException $e) {
            return response()->json(['message' => 'Student folder not found.'], 404);
        } catch (\Throwable $e) {
            Log::error('KeepsController deleteFiles Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Unable to delete file(s) due to a server error.'], 500);
        }
    }

    /** Stream Private Student Requirement File (Temporary Signed Route) */
    public function streamFile(Request $request, string $studentId, string $type)
    {
        if (! in_array($type, StudentRequirement::FILE_COLUMNS, true)) {
            abort(404, 'Requested document type does not exist.');
        }

        $student = Student::withTrashed()->with('requirement')->find($studentId);
        $rawPath = $student?->requirement?->$type;

        if (empty($rawPath)) {
            abort(404, 'File not found.');
        }

        $cleanPath = ltrim(str_replace('\\', '/', (string) $rawPath), '/');

        if (str_contains($cleanPath, '..')) {
            abort(403, 'Invalid file path.');
        }

        $disk = Storage::disk(StudentRequirement::STORAGE_DISK);

        if (! $disk->exists($cleanPath)) {
            abort(404, 'File not found in storage.');
        }

        $safeFilename = preg_replace('/[^A-Za-z0-9\-_\.]/', '_', basename($cleanPath)) ?: 'document';
        $mimeType = $disk->mimeType($cleanPath) ?: 'application/octet-stream';

        return $disk->response($cleanPath, $safeFilename, [
            'Content-Type' => $mimeType,
            'Content-Disposition' => "inline; filename=\"{$safeFilename}\"",
            'Cache-Control' => 'private, max-age=300',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
