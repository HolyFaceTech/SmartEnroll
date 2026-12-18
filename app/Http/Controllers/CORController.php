<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Student;
use App\Models\StudentRequirement;
use App\Models\Subject;
use Barryvdh\DomPDF\Facade\Pdf;
use Exception;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class CORController extends Controller
{
    /** Security Role */
    private function checkAccess($authUser)
    {
        if (! in_array($authUser->role, ['head', 'staff'])) {
            abort(403, 'Unauthorized Access. You do not have permission to manage CORs.');
        }
    }

    /** Student Data */
    public function getCORData($studentId)
    {
        try {
            $this->checkAccess(Auth::user());

            $student = Student::with(['academic.strand', 'academic.section', 'requirement', 'family'])->findOrFail($studentId);

            $termKey = explode(' ', trim($student->academic?->term ?? ''))[0];

            $subjects = Subject::where(function ($q) use ($student) {
                $q->where('strand_id', $student->academic?->strand_id)
                    ->orWhereNull('strand_id');
            })
                ->where('grade_level', $student->academic?->grade_level)
                ->where('term', 'LIKE', "%{$termKey}%")
                ->get();

            $photoUrl = null;
            if ($student->requirement && ! empty($student->requirement->photo_2x2)) {
                $photoUrl = $student->requirement?->signedFileUrl('photo_2x2');
            }

            $yy = now()->format('y');
            $g = preg_replace('/\D/', '', (string) ($student->academic?->grade_level ?? '0')) ?: '0';
            $t = preg_replace('/\D/', '', (string) ($student->academic?->term ?? '1')) ?: '1';
            $stDigits = preg_replace('/\D/', '', (string) ($student->student_number ?? ''));
            $nnnnn = $stDigits ? str_pad(substr($stDigits, -5), 5, '0', STR_PAD_LEFT) : (string) random_int(10000, 99999);
            $defaultAssessmentNo = "HF-{$yy}{$g}{$t}{$nnnnn}";

            return response()->json([
                'student' => $student,
                'suggested_subjects' => $subjects,
                'default_or' => $defaultAssessmentNo,
                'photo_url' => $photoUrl,
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ModelNotFoundException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('CORController getCORData Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load student COR data.'], 500);
        }
    }

    /** URL for Print COR */
    public function generateUrl(Request $request)
    {
        try {
            $this->checkAccess(Auth::user());

            $isGrade12ThirdTerm = str_contains((string) $request->input('info.grade_level', ''), '12')
                && str_contains(strtolower((string) $request->input('info.term', '')), '3');

            $rules = [
                'info' => 'required|array',
                'info.name' => 'required|string|max:255',
                'info.lrn' => 'required|string|max:32',
                'info.student_number' => 'nullable|string|max:50',
                'info.strand' => 'nullable|string|max:100',
                'info.grade_level' => 'nullable|string|max:50',
                'info.section_name' => 'nullable|string|max:100',
                'info.school_year' => 'nullable|string|max:50',
                'info.term' => 'nullable|string|max:50',

                'subjects' => 'nullable|array|max:30',
                'subjects.*.code' => 'nullable|string|max:100',
                'subjects.*.desc' => 'nullable|string|max:255',
                'subjects.*.sched' => 'nullable|string|max:150',
                'subjects.*.teacher' => 'nullable|string|max:150',

                'fees' => 'nullable|array|max:30',
                'fees.*.description' => 'nullable|string|max:255',
                'fees.*.amount' => 'nullable|numeric|min:0|max:1000000',
                'total_fees' => 'nullable|numeric|min:0|max:10000000',

                'or_number' => 'nullable|string|max:100',

                'signatories' => 'nullable|array',
                'signatories.adviser' => 'nullable|string|max:150',
                'signatories.finance' => 'nullable|string|max:150',
                'signatories.registrar' => 'nullable|string|max:150',

                'terms' => 'nullable|array',
                'terms.parent_name' => 'nullable|string|max:255',
                'terms.student_name' => 'nullable|string|max:255',

                'category' => $isGrade12ThirdTerm
                    ? 'required|in:Pursuing Higher Education,Pursuing Advance TVL,Work or Employment,Start a Business'
                    : 'nullable|string|max:100',
                'course' => $isGrade12ThirdTerm
                    ? 'required_if:category,Pursuing Higher Education|nullable|string|max:255'
                    : 'nullable|string|max:255',
                'printed_by' => 'nullable|string|max:150',
            ];

            $validated = $request->validate($rules);

            $tempId = Str::random(40);
            Cache::put('cor_data_'.$tempId, $validated, now()->addMinutes(5));

            $url = URL::temporarySignedRoute(
                'cor.print',
                now()->addMinutes(5),
                ['id' => $tempId]
            );

            $studentName = $validated['info']['name'];
            $lrn = $validated['info']['lrn'];

            ActivityLog::create([
                'user_id' => Auth::id(),
                'action' => 'export_pdf',
                'description' => "Exported PDF COR for student: {$studentName} (LRN: {$lrn})",
                'ip_address' => $request->ip(),
            ]);

            return response()->json(['url' => $url]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('CORController generateUrl Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to generate COR print URL.'], 500);
        }
    }

    /** Print COR */
    public function printCOR($tempId)
    {
        try {
            $data = Cache::get('cor_data_'.$tempId);

            if (! $data) {
                abort(404, 'Link expired or invalid.');
            }

            $data['logo'] = null;
            try {
                $path = public_path('images/logo.png');
                if (file_exists($path)) {
                    $data['logo'] = 'data:image/png;base64,'.base64_encode(file_get_contents($path));
                }
            } catch (Exception $e) {
                Log::warning('CORController printCOR Logo Warning: '.$e->getMessage());
            }

            $student = Student::with('requirement')->where('lrn', $data['info']['lrn'] ?? null)->first();
            $data['photo_2x2'] = null;

            if ($student && $student->requirement && $student->requirement->photo_2x2) {
                try {
                    $disk = Storage::disk(StudentRequirement::STORAGE_DISK);
                    $cleanPath = ltrim($student->requirement->photo_2x2, '/');
                    if ($disk->exists($cleanPath)) {
                        $photoPath = $disk->path($cleanPath);
                        $ext = pathinfo($photoPath, PATHINFO_EXTENSION);
                        $data['photo_2x2'] = 'data:image/'.$ext.';base64,'.base64_encode($disk->get($cleanPath));
                    }
                } catch (Exception $e) {
                    Log::warning('CORController printCOR Photo Warning: '.$e->getMessage());
                }
            }

            $data['printed_at'] = now()->format('F d, Y h:i A');

            $grade = $data['info']['grade_level'] ?? 'N/A';
            $section = $data['info']['section_name'] ?? 'TBA';
            $data['info']['grade_section'] = "$grade / $section";

            $pdf = Pdf::loadView('pdf.cor', $data);
            $pdf->setPaper('legal', 'portrait');

            $studentName = preg_replace('/[^A-Za-z0-9\-_ ]/', '', (string) ($data['info']['name'] ?? 'Student')) ?: 'Student';
            $studentGrade = preg_replace('/[^A-Za-z0-9\-_]/', '', (string) ($data['info']['grade_level'] ?? ''));
            $studentTerm = preg_replace('/[^A-Za-z0-9\-_]/', '', (string) ($data['info']['term'] ?? ''));

            $fileName = trim("COR - {$studentName} - {$studentGrade}{$studentTerm}").'.pdf';

            return $pdf->stream($fileName);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('CORController printCOR Error: '.$e->getMessage().' on line '.$e->getLine());
            abort(500, 'Failed to render Certificate of Registration PDF.');
        }
    }
}
