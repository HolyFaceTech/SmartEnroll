<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Strand;
use Barryvdh\DomPDF\Facade\Pdf;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class StrandController extends Controller
{
    /** Security Role */
    private function checkAccess($authUser)
    {
        if (! in_array($authUser->role, ['head', 'staff'])) {
            abort(403, 'Unauthorized Access. You do not have permission to manage Strands.');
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

    /** Data Cards */
    public function index(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $query = Strand::query();

            if ($request->has('search') && $request->search != '') {
                $searchTerm = $request->search;
                $query->where(function ($q) use ($searchTerm) {
                    $q->where('code', 'LIKE', '%'.$searchTerm.'%')
                        ->orWhere('description', 'LIKE', '%'.$searchTerm.'%');
                });
            }

            $query->withCount(['students' => function ($query) {
                $query->where('status', 'enrolled');
            }]);

            $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
            $strands = $query->latest()->paginate($perPage);

            return response()->json($strands);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('StrandController index Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load strand records. Please check your connection and try again.'], 500);
        }
    }

    /** Create */
    public function store(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $validated = $request->validate([
                'code' => 'required|unique:strands,code|max:20',
                'description' => 'required|string',
            ]);

            $strand = Strand::create($validated);

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'create',
                'description' => "Created strand: {$strand->code}",
                'ip_address' => $request->ip(),
            ]);

            Cache::forget('public_strands');

            return response()->json([
                'message' => 'Strand created successfully',
                'strand' => $strand,
            ], 201);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('StrandController store Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Unable to create strand record due to a server error. Please try again later.'], 500);
        }
    }

    /** Update */
    public function update(Request $request, $id)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $strand = Strand::find($id);

            if (! $strand) {
                return response()->json(['message' => 'Strand not found'], 404);
            }

            $validated = $request->validate([
                'code' => 'required|max:20|unique:strands,code,'.$id,
                'description' => 'required|string',
            ]);

            $strand->update($validated);

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'update',
                'description' => "Updated strand: {$strand->code}",
                'ip_address' => $request->ip(),
            ]);

            Cache::forget('public_strands');

            return response()->json([
                'message' => 'Strand updated successfully',
                'strand' => $strand,
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('StrandController update Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Unable to update strand record due to a server problem. Please try again.'], 500);
        }
    }

    /** Single Delete */
    public function destroy($id)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $strand = Strand::find($id);

            if ($strand) {
                $code = $strand->code;
                $strand->delete();

                ActivityLog::create([
                    'user_id' => $authUser->id,
                    'action' => 'delete',
                    'description' => "Deleted strand: {$code}",
                    'ip_address' => request()->ip(),
                ]);

                Cache::forget('public_strands');

                return response()->json(['message' => 'Strand deleted successfully']);
            }

            return response()->json(['message' => 'Deletion Failed: Strand not found or was already removed.'], 404);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('StrandController destroy Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'An error occurred while deleting the strand. Please check your network and try again.'], 500);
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
                'ids.*' => 'exists:strands,id',
            ], [
                'ids.max' => 'You can only delete up to 50 strands at a single time.',
            ]);

            $deletedCount = Strand::whereIn('id', $request->ids)->delete();

            if ($deletedCount > 0) {
                ActivityLog::create([
                    'user_id' => $authUser->id,
                    'action' => 'bulk_delete',
                    'description' => "Bulk deleted {$deletedCount} strand(s)",
                    'ip_address' => $request->ip(),
                ]);
            }

            Cache::forget('public_strands');

            return response()->json(['message' => 'Strands deleted successfully']);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('StrandController bulkDelete Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Unable to process bulk deletion due to a server error. Please try again.'], 500);
        }
    }

    /** Export CSV Master List */
    public function exportCsv(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $validated = $request->validate([
                'strand_id' => 'required|exists:strands,id',
            ]);

            $strand = Strand::findOrFail($validated['strand_id']);

            $students = $strand->students()
                ->where('students.status', 'enrolled')
                ->with(['profile', 'family', 'academic.section'])
                ->get()
                ->sortBy(function ($student) {
                    $sectionName = $student->academic?->section?->name ?? 'UNASSIGNED SECTION';

                    return strtolower($sectionName.'-'.$student->last_name);
                })
                ->values();

            if ($students->isEmpty()) {
                return response()->json([
                    'message' => 'No enrolled students found for this strand.',
                ], 422);
            }

            $grouped = $students->groupBy(function ($student) {
                return $student->academic?->section?->name ?: 'UNASSIGNED SECTION';
            });

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'export_csv',
                'description' => "Exported CSV masterlist for strand: {$strand->code}",
                'ip_address' => $request->ip(),
            ]);

            $currentYear = date('Y');
            $fileName = strtoupper($strand->code).'MasterList'.$currentYear.'.csv';

            $headers = [
                'NO.',
                'STUDENT NUMBER',
                'LRN',
                'LAST NAME',
                'FIRST NAME',
                'MIDDLE NAME',
                'SUFFIX',
                'GENDER',
                'DOB',
                'PLACE OF BIRTH',
                'CITIZENSHIP',
                'CIVIL STATUS',
                'RELIGION',
                'EMAIL',
                'CONTACT NUMBER',
                'HOME ADDRESS',
                'PROVINCIAL ADDRESS',
                'CURRENT SCHOOL ATTENDED',
                'STRAND',
                'SECTION',
                'GRADE LEVEL',
                'MODALITY',
                'GEN AVE',
                "FATHER'S NAME",
                "FATHER'S OCCUPATION",
                "FATHER'S CONTACT",
                "MOTHER'S NAME",
                "MOTHER'S OCCUPATION",
                "MOTHER'S CONTACT",
                "GUARDIAN'S NAME",
                "GUARDIAN'S OCCUPATION",
                "GUARDIAN'S CONTACT",
            ];

            return response()->streamDownload(function () use ($grouped, $headers, $strand) {
                $handle = fopen('php://output', 'w');

                fwrite($handle, "\xEF\xBB\xBF");

                $columnCount = count($headers);

                foreach ($grouped as $sectionName => $sectionStudents) {
                    $males = $sectionStudents->filter(fn ($s) => $s->profile?->gender !== 'Female');
                    $females = $sectionStudents->filter(fn ($s) => $s->profile?->gender === 'Female');
                    $total = $males->count() + $females->count();

                    fputcsv($handle, array_merge([
                        $this->sanitizeCsvCell("SECTION: {$sectionName}"),
                        "TOTAL ENROLLED: {$total}",
                    ], array_fill(0, $columnCount - 2, '')));

                    fputcsv($handle, $headers);

                    $counter = 1;

                    foreach (['MALE' => $males, 'FEMALE' => $females] as $genderLabel => $list) {
                        fputcsv($handle, array_merge(
                            [$genderLabel],
                            array_fill(0, $columnCount - 1, '')
                        ));

                        foreach ($list as $s) {
                            fputcsv($handle, [
                                $counter++,
                                $this->sanitizeCsvCell(filled($s->student_number) ? $s->student_number : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->lrn) ? $s->lrn : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->last_name) ? $s->last_name : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->first_name) ? $s->first_name : 'N/A'),
                                $this->sanitizeCsvCell($s->middle_name ?? ''),
                                $this->sanitizeCsvCell($s->suffix ?? ''),
                                $this->sanitizeCsvCell(filled($s->profile?->gender) ? $s->profile->gender : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->profile?->date_of_birth) ? $s->profile->date_of_birth : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->profile?->place_of_birth) ? $s->profile->place_of_birth : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->profile?->citizenship) ? $s->profile->citizenship : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->profile?->civil_status) ? $s->profile->civil_status : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->profile?->religion) ? $s->profile->religion : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->email) ? $s->email : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->contact_number) ? $s->contact_number : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->profile?->home_address) ? $s->profile->home_address : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->profile?->provincial_address) ? $s->profile->provincial_address : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->academic?->current_school_attended) ? $s->academic->current_school_attended : 'N/A'),
                                $this->sanitizeCsvCell(filled($strand->code) ? $strand->code : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->academic?->section?->name) ? $s->academic->section->name : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->academic?->grade_level) ? $s->academic->grade_level : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->academic?->learning_modality) ? $s->academic->learning_modality : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->academic?->general_average) ? $s->academic->general_average : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->family?->father_name) ? $s->family->father_name : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->family?->father_occupation) ? $s->family->father_occupation : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->family?->father_contact) ? $s->family->father_contact : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->family?->mother_name) ? $s->family->mother_name : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->family?->mother_occupation) ? $s->family->mother_occupation : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->family?->mother_contact) ? $s->family->mother_contact : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->family?->guardian_name) ? $s->family->guardian_name : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->family?->guardian_occupation) ? $s->family->guardian_occupation : 'N/A'),
                                $this->sanitizeCsvCell(filled($s->family?->guardian_contact) ? $s->family->guardian_contact : 'N/A'),
                            ]);
                        }
                    }

                    fputcsv($handle, []);
                }

                fclose($handle);
            }, $fileName, [
                'Content-Type' => 'text/csv; charset=UTF-8',
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('StrandController exportCsv Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to export CSV masterlist due to server error.'], 500);
        }
    }

    /** Export PDF Master List View */
    public function exportPdf(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $strandId = $request->input('strand_id');
            $strand = Strand::findOrFail($strandId);

            if ($request->boolean('log')) {
                ActivityLog::create([
                    'user_id' => $authUser->id,
                    'action' => 'export_pdf',
                    'description' => "Exported PDF masterlist for strand: {$strand->code}",
                    'ip_address' => $request->ip(),
                ]);

                $url = URL::temporarySignedRoute(
                    'strand.masterlist.download',
                    now()->addMinutes(30),
                    [
                        'strand' => $strand->id,
                        'pb' => $authUser->first_name.' '.$authUser->last_name,
                    ]
                );

                return response()->json([
                    'message' => 'Export logged successfully.',
                    'url' => $url,
                ]);
            }

            $students = $strand->students()
                ->where('students.status', 'enrolled')
                ->leftJoin('sections', 'student_academics.section_id', '=', 'sections.id')
                ->leftJoin('student_profiles', 'students.id', '=', 'student_profiles.student_id')
                ->select(
                    'students.id', 'students.student_number', 'students.lrn',
                    'students.first_name', 'students.last_name', 'students.middle_name', 'students.suffix',
                    'sections.name as section_name',
                    'student_profiles.gender',
                    'student_academics.learning_modality'
                )
                ->orderBy('sections.name')
                ->orderBy('student_profiles.gender', 'desc')
                ->orderBy('students.last_name')
                ->get();

            return response()->json([
                'strand_code' => $strand->code,
                'students' => $students,
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('StrandController exportPdf Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to prepare PDF data. Please try again.'], 500);
        }
    }

    /** Download PDF Master List */
    public function downloadStrandMasterlist(Request $request, $id)
    {
        if (! $request->hasValidSignature()) {
            abort(401, 'Invalid or expired download link. Please generate a new PDF request.');
        }

        $strand = Strand::findOrFail($id);

        $students = $strand->students()
            ->where('students.status', 'enrolled')
            ->leftJoin('sections', 'student_academics.section_id', '=', 'sections.id')
            ->leftJoin('student_profiles', 'students.id', '=', 'student_profiles.student_id')
            ->select(
                'students.*',
                'sections.name as section_name',
                'student_profiles.gender',
                'student_academics.learning_modality'
            )
            ->orderBy('sections.name')
            ->orderBy('student_profiles.gender', 'desc')
            ->orderBy('students.last_name')
            ->get();

        $pdf = Pdf::loadView('pdf.strand_masterlist', [
            'strand' => $strand,
            'students' => $students,
            'printedBy' => $request->query('pb', 'System Admin'),
        ]);

        $currentYear = date('Y');
        $fileName = strtoupper($strand->code).'MasterList'.$currentYear.'.pdf';

        return $pdf->download($fileName);
    }
}
