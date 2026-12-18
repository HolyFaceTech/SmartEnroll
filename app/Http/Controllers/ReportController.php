<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\EnrollmentSetting;
use App\Models\Request as DocumentRequest;
use App\Models\Section;
use App\Models\Strand;
use App\Models\StudentAcademic;
use App\Models\User;
use App\Services\Reports\AcademicReportService;
use App\Services\Reports\GovernanceReportService;
use Barryvdh\DomPDF\Facade\Pdf;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class ReportController extends Controller
{
    /**
     * Centralized Report Registry (RBAC, Paper Setup, Blade View, Service Group)
     */
    private const REPORT_REGISTRY = [
        'student-summary' => [
            'title' => 'Formal Student Statistical Summary',
            'roles' => ['admin', 'head', 'staff'],
            'service' => 'academic',
            'view' => 'pdf.reports.student_summary',
            'paper' => 'a4',
            'orientation' => 'portrait',
        ],
        'school-masterlist' => [
            'title' => 'Complete School-Wide Masterlist',
            'roles' => ['admin', 'head', 'staff'],
            'service' => 'academic',
            'view' => 'pdf.reports.school_masterlist',
            'paper' => 'legal',
            'orientation' => 'landscape',
        ],
        'section-capacity' => [
            'title' => 'Section Capacity & Slot Utilization Report',
            'roles' => ['admin', 'head', 'staff'],
            'service' => 'academic',
            'view' => 'pdf.reports.section_capacity',
            'paper' => 'a4',
            'orientation' => 'portrait',
        ],
        'incomplete-requirements' => [
            'title' => 'Incomplete Requirements & Deficiency Report',
            'roles' => ['admin', 'head', 'staff'],
            'service' => 'academic',
            'view' => 'pdf.reports.incomplete_requirements',
            'paper' => 'a4',
            'orientation' => 'landscape',
        ],
        'document-requests' => [
            'title' => 'Document Request & Issuance Report',
            'roles' => ['admin', 'head', 'staff'],
            'service' => 'governance',
            'view' => 'pdf.reports.document_requests',
            'paper' => 'a4',
            'orientation' => 'landscape',
        ],
        'curriculum-checklist' => [
            'title' => 'Curriculum & Subject Offering Checklist',
            'roles' => ['admin', 'head', 'staff'],
            'service' => 'academic',
            'view' => 'pdf.reports.curriculum_checklist',
            'paper' => 'a4',
            'orientation' => 'portrait',
        ],
        'enrollment-trend' => [
            'title' => 'Enrollment Trend & Academic Profile Report',
            'roles' => ['admin', 'head'],
            'service' => 'academic',
            'view' => 'pdf.reports.enrollment_trend',
            'paper' => 'a4',
            'orientation' => 'portrait',
        ],
        'user-accounts' => [
            'title' => 'User Accounts & Access Audit Report',
            'roles' => ['admin', 'head'],
            'service' => 'governance',
            'view' => 'pdf.reports.user_accounts',
            'paper' => 'a4',
            'orientation' => 'landscape',
        ],
        'staff-activity' => [
            'title' => 'Staff Activity & Productivity Summary Report',
            'roles' => ['admin', 'head'],
            'service' => 'governance',
            'view' => 'pdf.reports.staff_activity',
            'paper' => 'a4',
            'orientation' => 'landscape',
        ],
        'system-health' => [
            'title' => 'System Status, Maintenance & Recycle Bin Report',
            'roles' => ['admin'],
            'service' => 'governance',
            'view' => 'pdf.reports.system_health',
            'paper' => 'a4',
            'orientation' => 'portrait',
        ],
    ];

    public function __construct(
        private AcademicReportService $academicService,
        private GovernanceReportService $governanceService
    ) {}

    /** Security Role Check */
    private function checkReportAccess($authUser, string $type): array
    {
        if (! isset(self::REPORT_REGISTRY[$type])) {
            abort(404, 'Requested report type does not exist.');
        }

        $config = self::REPORT_REGISTRY[$type];

        if (! in_array($authUser->role, $config['roles'], true)) {
            abort(403, 'Unauthorized Access. You do not have permission to generate this report.');
        }

        return $config;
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

    /** Pre-load Filter Metadata for the Reports Hub Modal */
    public function meta()
    {
        try {
            $authUser = Auth::user();

            if (! in_array($authUser->role, ['admin', 'head', 'staff'], true)) {
                abort(403, 'Unauthorized Access.');
            }

            $setting = EnrollmentSetting::latest()->first();

            $schoolYears = StudentAcademic::query()
                ->join('students', 'student_academics.student_id', '=', 'students.id')
                ->whereNull('students.deleted_at')
                ->whereNotNull('student_academics.school_year')
                ->distinct()
                ->orderByDesc('student_academics.school_year')
                ->pluck('student_academics.school_year')
                ->values();

            if ($setting && ! $schoolYears->contains($setting->school_year)) {
                $schoolYears->prepend($setting->school_year);
            }

            if ($schoolYears->isEmpty()) {
                $defaultSy = date('Y').'-'.(date('Y') + 1);
                $schoolYears->push($defaultSy);
            }

            $strands = Strand::select('id', 'code', 'description')
                ->orderBy('code')
                ->get();

            $sections = Section::select('id', 'name', 'grade_level', 'strand_id', 'capacity')
                ->orderBy('grade_level')
                ->orderBy('name')
                ->get();

            $documentTypes = DocumentRequest::query()
                ->whereNotNull('type')
                ->distinct()
                ->orderBy('type')
                ->pluck('type')
                ->values();

            $processors = User::withTrashed()
                ->whereIn('role', ['head', 'staff'])
                ->select('id', 'first_name', 'middle_name', 'last_name', 'suffix', 'role')
                ->orderBy('last_name')
                ->get()
                ->map(fn ($u) => [
                    'id' => $u->id,
                    'full_name' => $u->full_name,
                    'role' => $u->role,
                ]);

            $activityActions = [];
            if (in_array($authUser->role, ['admin', 'head'], true)) {
                $activityActions = ActivityLog::query()
                    ->select('action')
                    ->distinct()
                    ->orderBy('action')
                    ->pluck('action')
                    ->values();
            }

            $allowedReports = collect(self::REPORT_REGISTRY)
                ->filter(fn ($cfg) => in_array($authUser->role, $cfg['roles'], true))
                ->keys()
                ->values();

            return response()->json([
                'active_setting' => $setting ? [
                    'school_year' => $setting->school_year,
                    'term' => $setting->term,
                    'start_date' => $setting->start_date?->format('Y-m-d'),
                    'end_date' => $setting->end_date?->format('Y-m-d'),
                ] : null,
                'school_years' => $schoolYears,
                'strands' => $strands,
                'sections' => $sections,
                'document_types' => $documentTypes,
                'staff_users' => $processors,
                'activity_actions' => $activityActions,
                'allowed_reports' => $allowedReports,
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('ReportController meta Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load report filter options.'], 500);
        }
    }

    /** Generate Temporary Signed PDF URL */
    public function generatePdfUrl(Request $request, string $type)
    {
        try {
            $authUser = Auth::user();
            $config = $this->checkReportAccess($authUser, $type);
            $filters = $this->validateFilters($request, $type, $authUser);

            // Verify dataset is non-empty before logging or issuing a download link
            $payload = $this->buildReportData($type, $config, $filters, $authUser->role);

            if (empty($payload['has_data'])) {
                return response()->json([
                    'message' => $payload['empty_message'] ?? 'No matching records found for the selected filters.',
                ], 422);
            }

            $token = Str::random(40);
            Cache::put("report_pdf_{$token}", [
                'type' => $type,
                'filters' => $filters,
                'actor_role' => $authUser->role,
                'generated_by' => $authUser->full_name,
                'registrar_name' => $filters['registrar_name'] ?? 'N/A',
                'payload' => $payload,
            ], now()->addMinutes(15));

            $url = URL::temporarySignedRoute(
                'reports.download.pdf',
                now()->addMinutes(15),
                ['token' => $token]
            );

            $filterDesc = $payload['filter_summary'] ?? '';
            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'export_pdf',
                'description' => "Exported PDF report: {$config['title']}".($filterDesc ? " ({$filterDesc})" : ''),
                'ip_address' => $request->ip(),
            ]);

            return response()->json([
                'message' => 'Report PDF is ready for download.',
                'url' => $url,
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error("ReportController generatePdfUrl ({$type}) Error: ".$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to generate report PDF due to a server error.'], 500);
        }
    }

    /** Signed PDF Download */
    public function downloadPdf(Request $request, string $token)
    {
        try {
            if (! $request->hasValidSignature()) {
                abort(401, 'Invalid or expired download link. Please generate a new report.');
            }

            $cached = Cache::get("report_pdf_{$token}");

            if (! $cached || ! isset(self::REPORT_REGISTRY[$cached['type']])) {
                abort(404, 'Report link has expired. Please generate the report again.');
            }

            $type = $cached['type'];
            $config = self::REPORT_REGISTRY[$type];
            $payload = $cached['payload'] ?? $this->buildReportData($type, $config, $cached['filters'], $cached['actor_role']);

            $logoData = null;
            $logoPath = public_path('images/logo.png');
            if (file_exists($logoPath)) {
                $logoData = 'data:image/png;base64,'.base64_encode(file_get_contents($logoPath));
            }

            $viewData = array_merge($payload, [
                'report_title' => $payload['report_title'] ?? $config['title'],
                'logo_data' => $logoData,
                'date_generated' => now()->format('F d, Y h:i A'),
                'generated_by' => $cached['generated_by'],
                'registrar_name' => $cached['registrar_name'] ?: 'N/A',
                'report_id' => 'RPT-'.strtoupper(substr($token, 0, 8)),
                'paper_orientation' => $config['orientation'],
            ]);

            $pdf = Pdf::loadView($config['view'], $viewData);
            $pdf->setPaper($config['paper'], $config['orientation']);

            $fileSlug = Str::studly($type);
            $fileName = "{$fileSlug}_".now()->format('Ymd_His').'.pdf';

            return $pdf->download($fileName);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('ReportController downloadPdf Error: '.$e->getMessage().' on line '.$e->getLine());
            abort(500, 'Failed to render report PDF.');
        }
    }

    /** CSV Export */
    public function exportCsv(Request $request, string $type)
    {
        try {
            $authUser = Auth::user();
            $config = $this->checkReportAccess($authUser, $type);
            $filters = $this->validateFilters($request, $type, $authUser);

            $payload = $this->buildReportData($type, $config, $filters, $authUser->role);

            if (empty($payload['has_data'])) {
                return response()->json([
                    'message' => $payload['empty_message'] ?? 'No matching records found for the selected filters.',
                ], 422);
            }

            $csvBlocks = $this->buildCsvRows($type, $config, $payload);
            $filterDesc = $payload['filter_summary'] ?? '';
            $reportTitle = $payload['report_title'] ?? $config['title'];

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'export_csv',
                'description' => "Exported CSV report: {$reportTitle}".($filterDesc ? " ({$filterDesc})" : ''),
                'ip_address' => $request->ip(),
            ]);

            $fileSlug = Str::studly($type);
            $fileName = "{$fileSlug}_".now()->format('Ymd_His').'.csv';
            $generatedBy = $authUser->full_name;
            $generatedAt = now()->format('F d, Y h:i A');

            return response()->streamDownload(function () use ($reportTitle, $filterDesc, $generatedBy, $generatedAt, $csvBlocks) {
                $handle = fopen('php://output', 'w');

                // UTF-8 BOM for Excel compatibility (Ñ/ñ safe)
                fwrite($handle, "\xEF\xBB\xBF");

                // Standard Metadata Header
                fputcsv($handle, [$this->sanitizeCsvCell('HOLY FACE OF JESUS LYCEUM OF SAN JOSE INC.')]);
                fputcsv($handle, [$this->sanitizeCsvCell(strtoupper($reportTitle))]);
                fputcsv($handle, [$this->sanitizeCsvCell('Applied Filters: '.($filterDesc ?: 'All Records'))]);
                fputcsv($handle, [$this->sanitizeCsvCell("Generated By: {$generatedBy} | Date: {$generatedAt}")]);
                fputcsv($handle, []);

                foreach ($csvBlocks as $block) {
                    if (! empty($block['section_title'])) {
                        fputcsv($handle, [$this->sanitizeCsvCell($block['section_title'])]);
                    }

                    if (! empty($block['headers'])) {
                        fputcsv($handle, array_map(fn ($h) => $this->sanitizeCsvCell($h), $block['headers']));
                    }

                    foreach ($block['rows'] as $row) {
                        fputcsv($handle, array_map(fn ($cell) => $this->sanitizeCsvCell($cell), $row));
                    }

                    if (! empty($block['totals'])) {
                        fputcsv($handle, array_map(fn ($cell) => $this->sanitizeCsvCell($cell), $block['totals']));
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
            Log::error("ReportController exportCsv ({$type}) Error: ".$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to export report CSV due to a server error.'], 500);
        }
    }

    /** Per-Report Input Validation with Role Scope Enforcement */
    private function validateFilters(Request $request, string $type, $authUser): array
    {
        $allowedUserRoleFilter = $authUser->role === 'admin'
            ? 'nullable|in:all,admin,head,staff'
            : 'nullable|in:all,head,staff';

        $rules = match ($type) {
            'student-summary' => [
                'school_year' => ['required', 'string', 'regex:/^\d{4}-\d{4}$/'],
                'report_type' => 'required|in:overview,enrolled,pending,on hold,drop out,graduate,released',
                'term' => 'nullable|in:all,1st,2nd,3rd',
                'grade_level' => 'nullable|in:all,11,12',
                'strand_id' => 'nullable|exists:strands,id',
                'registrar_name' => 'nullable|string|max:150',
            ],
            'school-masterlist' => [
                'school_year' => ['required', 'string', 'regex:/^\d{4}-\d{4}$/'],
                'layout' => 'required|in:grouped,flat',
                'term' => 'nullable|in:all,1st,2nd,3rd',
                'grade_level' => 'nullable|in:all,11,12',
                'strand_id' => 'nullable|exists:strands,id',
                'status' => 'nullable|in:all,pending,enrolled,on hold,graduate,drop out,released',
                'learning_modality' => 'nullable|in:all,Face-to-Face,Modular',
                'registrar_name' => 'nullable|string|max:150',
            ],
            'section-capacity' => [
                'grade_level' => 'nullable|in:all,11,12',
                'strand_id' => 'nullable|exists:strands,id',
                'slot_status' => 'nullable|in:all,full,near_full,open',
                'registrar_name' => 'nullable|string|max:150',
            ],
            'incomplete-requirements' => [
                'school_year' => ['required', 'string', 'regex:/^\d{4}-\d{4}$/'],
                'check_mode' => 'required|in:digital,hard_copy,both',
                'grade_level' => 'nullable|in:all,11,12',
                'strand_id' => 'nullable|exists:strands,id',
                'section_id' => 'nullable|exists:sections,id',
                'status' => 'nullable|in:all,pending,enrolled,on hold,graduate,drop out,released',
                'missing_doc' => 'nullable|in:all,psa,form_137,good_moral,diploma,form_138,photo_2x2,saf_annex_e_g11,saf_annex_e_g12',
                'registrar_name' => 'nullable|string|max:150',
            ],
            'document-requests' => [
                'start_date' => 'required|date',
                'end_date' => 'required|date|after_or_equal:start_date',
                'status' => 'nullable|in:all,pending,released',
                'document_type' => 'nullable|string|max:255',
                'user_id' => 'nullable|exists:users,id',
                'registrar_name' => 'nullable|string|max:150',
            ],
            'curriculum-checklist' => [
                'strand_id' => ['nullable', 'string', function ($attribute, $value, $fail) {
                    if (! in_array($value, ['all', 'core', ''], true) && ! Strand::where('id', $value)->exists()) {
                        $fail('The selected strand is invalid.');
                    }
                }],
                'grade_level' => 'nullable|in:all,11,12',
                'term' => 'nullable|in:all,1st,2nd,3rd',
                'registrar_name' => 'nullable|string|max:150',
            ],
            'enrollment-trend' => [
                'school_year' => ['required', 'string', 'regex:/^\d{4}-\d{4}$/'],
                'start_date' => 'required|date',
                'end_date' => 'required|date|after_or_equal:start_date',
                'grouping' => 'required|in:daily,weekly',
                'grade_level' => 'nullable|in:all,11,12',
                'strand_id' => 'nullable|exists:strands,id',
                'registrar_name' => 'nullable|string|max:150',
            ],
            'user-accounts' => [
                'role' => $allowedUserRoleFilter,
                'status' => 'nullable|in:all,active,inactive',
                'verification' => 'nullable|in:all,verified,unverified',
                'registrar_name' => 'nullable|string|max:150',
            ],
            'staff-activity' => [
                'start_date' => 'required|date',
                'end_date' => 'required|date|after_or_equal:start_date',
                'role' => $allowedUserRoleFilter,
                'action' => 'nullable|string|max:100',
                'registrar_name' => 'nullable|string|max:150',
            ],
            'system-health' => [
                'start_date' => 'required|date',
                'end_date' => 'required|date|after_or_equal:start_date',
                'system_status' => 'nullable|in:all,processing,done',
                'registrar_name' => 'nullable|string|max:150',
            ],
        };

        return $request->validate($rules);
    }

    /** Route Report Computation to Appropriate Service */
    private function buildReportData(string $type, array $config, array $filters, string $actorRole): array
    {
        if ($config['service'] === 'academic') {
            return $this->academicService->build($type, $filters);
        }

        return $this->governanceService->build($type, $filters, $actorRole);
    }

    /** Route CSV Formatting to Appropriate Service */
    private function buildCsvRows(string $type, array $config, array $payload): array
    {
        if ($config['service'] === 'academic') {
            return $this->academicService->toCsvBlocks($type, $payload);
        }

        return $this->governanceService->toCsvBlocks($type, $payload);
    }
}
