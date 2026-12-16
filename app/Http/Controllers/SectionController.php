<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\EnrollmentSetting;
use App\Models\Section;
use Barryvdh\DomPDF\Facade\Pdf;
use Exception;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class SectionController extends Controller
{
    /** Security Role */
    private function checkAccess($authUser)
    {
        if (! in_array($authUser->role, ['head', 'staff'])) {
            abort(403, 'Unauthorized Access. You do not have permission to manage Sections.');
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

            $query = Section::with('strand');

            if ($request->has('search') && $request->search != '') {
                $searchTerm = $request->search;
                $query->where('name', 'LIKE', '%'.$searchTerm.'%');
            }

            $query->withCount(['students as enrolled_count' => function ($query) {
                $query->where('students.status', 'enrolled');
            }]);

            $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
            $sections = $query->latest()->paginate($perPage);

            return response()->json($sections);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('SectionController index Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load section records.'], 500);
        }
    }

    /** Create */
    public function store(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $validated = $request->validate([
                'name' => 'required|string|max:50|unique:sections,name',
                'strand_id' => 'required|exists:strands,id',
                'grade_level' => 'required|in:11,12',
                'capacity' => 'required|integer|min:1',
            ]);

            $section = Section::create($validated);

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'create',
                'description' => "Created section: {$section->name}",
                'ip_address' => $request->ip(),
            ]);

            return response()->json(['message' => 'Section Created successfully', 'section' => $section], 201);
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('SectionController store Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to create section due to server error.'], 500);
        }
    }

    /** Update */
    public function update(Request $request, $id)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $section = Section::findOrFail($id);

            $validated = $request->validate([
                'name' => 'required|string|max:50|unique:sections,name,'.$id,
                'strand_id' => 'required|exists:strands,id',
                'grade_level' => 'required|in:11,12',
                'capacity' => 'required|integer|min:1',
            ]);

            $section->update($validated);

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'update',
                'description' => "Updated section: {$section->name}",
                'ip_address' => $request->ip(),
            ]);

            return response()->json(['message' => 'Section Updated successfully', 'section' => $section]);
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (ModelNotFoundException $e) {
            return response()->json(['message' => 'Section record not found or was already deleted.'], 404);
        } catch (Exception $e) {
            Log::error('SectionController update Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to update section due to server error.'], 500);
        }
    }

    /** Single Delete */
    public function destroy($id)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $section = Section::findOrFail($id);
            $name = $section->name;

            $section->delete();

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'delete',
                'description' => "Deleted section: {$name}",
                'ip_address' => request()->ip(),
            ]);

            return response()->json(['message' => 'Section Deleted successfully']);
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (ModelNotFoundException $e) {
            return response()->json(['message' => 'Section record not found or was already deleted.'], 404);
        } catch (Exception $e) {
            Log::error('SectionController destroy Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to delete section.'], 500);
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
                'ids.*' => 'exists:sections,id',
            ], [
                'ids.max' => 'You can only delete up to 50 sections at a single time.',
            ]);

            $deletedCount = Section::whereIn('id', $request->ids)->delete();

            if ($deletedCount > 0) {
                ActivityLog::create([
                    'user_id' => $authUser->id,
                    'action' => 'bulk_delete',
                    'description' => "Bulk deleted {$deletedCount} section(s)",
                    'ip_address' => $request->ip(),
                ]);
            }

            return response()->json(['message' => 'Sections deleted successfully.']);
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('SectionController bulkDelete Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to process bulk deletion.'], 500);
        }
    }

    /** Export CSV Master List */
    public function exportCsv(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $validated = $request->validate([
                'section_id' => 'required|exists:sections,id',
            ]);

            $section = Section::with('strand')->findOrFail($validated['section_id']);

            $students = $section->students()
                ->where('students.status', 'enrolled')
                ->with(['profile', 'family', 'academic'])
                ->get()
                ->sortBy('last_name')
                ->values();

            if ($students->isEmpty()) {
                return response()->json([
                    'message' => 'No enrolled students found in this section.',
                ], 422);
            }

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'export_csv',
                'description' => "Exported CSV masterlist for section: {$section->name}",
                'ip_address' => $request->ip(),
            ]);

            $fileName = strtoupper($section->name).'MasterList'.date('Y').'.csv';
            $strandCode = $section->strand?->code ?? 'N/A';

            return response()->streamDownload(function () use ($section, $strandCode, $students) {
                $handle = fopen('php://output', 'w');

                fwrite($handle, "\xEF\xBB\xBF");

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
                    'STRAND',
                    'SECTION',
                    'GRADE LEVEL',
                    'MODALITY',
                    'CURRENT SCHOOL ATTENDED',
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

                fputcsv($handle, [
                    $this->sanitizeCsvCell("SECTION: {$section->name}"),
                    $this->sanitizeCsvCell("STRAND: {$strandCode}"),
                    $this->sanitizeCsvCell("TOTAL ENROLLED: {$students->count()}"),
                ]);
                fputcsv($handle, $headers);

                $males = $students->filter(fn ($s) => $s->profile?->gender !== 'Female')->values();
                $females = $students->filter(fn ($s) => $s->profile?->gender === 'Female')->values();

                $writeGroup = function ($label, $group) use ($handle, $section, $strandCode) {
                    fputcsv($handle, [$label]);

                    foreach ($group as $index => $s) {
                        fputcsv($handle, [
                            $index + 1,
                            $this->sanitizeCsvCell($s->student_number ?? 'N/A'),
                            $this->sanitizeCsvCell($s->lrn ?? 'N/A'),
                            $this->sanitizeCsvCell($s->last_name ?? 'N/A'),
                            $this->sanitizeCsvCell($s->first_name ?? 'N/A'),
                            $this->sanitizeCsvCell($s->middle_name ?? ''),
                            $this->sanitizeCsvCell($s->suffix ?? ''),
                            $this->sanitizeCsvCell($s->profile?->gender ?? 'N/A'),
                            $this->sanitizeCsvCell($s->profile?->date_of_birth ? $s->profile->date_of_birth->format('Y-m-d') : 'N/A'),
                            $this->sanitizeCsvCell($s->profile?->place_of_birth ?? 'N/A'),
                            $this->sanitizeCsvCell($s->profile?->citizenship ?? 'N/A'),
                            $this->sanitizeCsvCell($s->profile?->civil_status ?? 'N/A'),
                            $this->sanitizeCsvCell($s->profile?->religion ?? 'N/A'),
                            $this->sanitizeCsvCell($s->email ?? 'N/A'),
                            $this->sanitizeCsvCell($s->contact_number ?? 'N/A'),
                            $this->sanitizeCsvCell($s->profile?->home_address ?? 'N/A'),
                            $this->sanitizeCsvCell($s->profile?->provincial_address ?? 'N/A'),
                            $this->sanitizeCsvCell($strandCode),
                            $this->sanitizeCsvCell($section->name),
                            $this->sanitizeCsvCell($s->academic?->grade_level ?? 'N/A'),
                            $this->sanitizeCsvCell($s->academic?->learning_modality ?? 'N/A'),
                            $this->sanitizeCsvCell($s->academic?->current_school_attended ?? 'N/A'),
                            $this->sanitizeCsvCell($s->academic?->general_average ?? 'N/A'),
                            $this->sanitizeCsvCell($s->family?->father_name ?? 'N/A'),
                            $this->sanitizeCsvCell($s->family?->father_occupation ?? 'N/A'),
                            $this->sanitizeCsvCell($s->family?->father_contact ?? 'N/A'),
                            $this->sanitizeCsvCell($s->family?->mother_name ?? 'N/A'),
                            $this->sanitizeCsvCell($s->family?->mother_occupation ?? 'N/A'),
                            $this->sanitizeCsvCell($s->family?->mother_contact ?? 'N/A'),
                            $this->sanitizeCsvCell($s->family?->guardian_name ?? 'N/A'),
                            $this->sanitizeCsvCell($s->family?->guardian_occupation ?? 'N/A'),
                            $this->sanitizeCsvCell($s->family?->guardian_contact ?? 'N/A'),
                        ]);
                    }
                };

                $writeGroup('MALE', $males);
                $writeGroup('FEMALE', $females);

                fclose($handle);
            }, $fileName, [
                'Content-Type' => 'text/csv; charset=UTF-8',
            ]);
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('SectionController exportCsv Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to export CSV data.'], 500);
        }
    }

    /** Export PDF Master List View */
    public function exportPdf(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $sectionId = $request->input('section_id');
            $section = Section::findOrFail($sectionId);

            if ($request->boolean('log')) {
                ActivityLog::create([
                    'user_id' => $authUser->id,
                    'action' => 'export_pdf',
                    'description' => "Exported PDF masterlist for section: {$section->name}",
                    'ip_address' => $request->ip(),
                ]);

                $url = URL::temporarySignedRoute(
                    'section.masterlist.download',
                    now()->addMinutes(30),
                    [
                        'section' => $section->id,
                        'pb' => $authUser->first_name.' '.$authUser->last_name,
                    ]
                );

                return response()->json([
                    'message' => 'Export logged successfully.',
                    'url' => $url,
                ]);
            }

            $students = $section->students()
                ->where('students.status', 'enrolled')
                ->leftJoin('student_profiles', 'students.id', '=', 'student_profiles.student_id')
                ->select(
                    'students.id', 'students.student_number', 'students.lrn',
                    'students.first_name', 'students.last_name', 'students.middle_name', 'students.suffix',
                    'student_profiles.gender',
                    'student_academics.learning_modality'
                )
                ->orderBy('student_profiles.gender', 'desc')
                ->orderBy('students.last_name')
                ->get();

            return response()->json([
                'section_name' => $section->name,
                'grade_level' => $section->grade_level,
                'students' => $students,
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('SectionController exportPdf Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to prepare PDF data.'], 500);
        }
    }

    /** Download PDF Master List */
    public function downloadSectionMasterlist(Request $request, $id)
    {
        if (! $request->hasValidSignature()) {
            abort(401, 'Invalid or expired download link. Please generate a new PDF request.');
        }

        $section = Section::with('strand')->findOrFail($id);
        $settings = EnrollmentSetting::first();
        $schoolYear = $settings ? $settings->school_year : date('Y').'-'.(date('Y') + 1);

        $students = $section->students()
            ->where('students.status', 'enrolled')
            ->leftJoin('student_profiles', 'students.id', '=', 'student_profiles.student_id')
            ->select(
                'students.*',
                'student_profiles.gender',
                'student_academics.learning_modality'
            )
            ->orderBy('student_profiles.gender', 'desc')
            ->orderBy('students.last_name')
            ->get();

        $pdf = Pdf::loadView('pdf.section_masterlist', [
            'section' => $section,
            'students' => $students,
            'schoolYear' => $schoolYear,
            'printedBy' => $request->query('pb', 'System Admin'),
        ]);

        $currentYear = date('Y');
        $fileName = strtoupper($section->name).'MasterList'.$currentYear.'.pdf';

        return $pdf->download($fileName);
    }
}
