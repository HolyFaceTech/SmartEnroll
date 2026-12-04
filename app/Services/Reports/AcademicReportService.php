<?php

namespace App\Services\Reports;

use App\Models\EnrollmentSetting;
use App\Models\Section;
use App\Models\Strand;
use App\Models\Student;
use App\Models\Subject;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class AcademicReportService
{
    private const DIGITAL_DOCS = [
        'psa' => 'PSA Birth Cert',
        'form_137' => 'Form 137 / SF10',
        'good_moral' => 'Good Moral',
        'diploma' => 'Grade 10 Diploma',
        'form_138' => 'Report Card (F138)',
        'photo_2x2' => '2x2 Photo',
    ];

    private const HARD_COPY_DOCS = [
        'psa' => ['key' => 'psa', 'label' => 'PSA Birth Cert', 'grade_only' => null],
        'form_137' => ['key' => 'form137', 'label' => 'Form 137 / SF10', 'grade_only' => null],
        'good_moral' => ['key' => 'good_moral', 'label' => 'Good Moral', 'grade_only' => null],
        'diploma' => ['key' => 'diploma', 'label' => 'Grade 10 Diploma', 'grade_only' => null],
        'form_138' => ['key' => 'card', 'label' => 'Report Card (F138)', 'grade_only' => null],
        'photo_2x2' => ['key' => 'picture', 'label' => '2x2 Photo', 'grade_only' => null],
        'saf_annex_e_g11' => ['key' => 'saf_annex_e_g11', 'label' => 'SAF Annex E & F (G11)', 'grade_only' => null],
        'saf_annex_e_g12' => ['key' => 'saf_annex_e_g12', 'label' => 'SAF Annex E & F (G12)', 'grade_only' => '12'],
    ];

    private const STUDENT_STATUSES = [
        'enrolled' => 'Officially Enrolled',
        'pending' => 'Pending',
        'on hold' => 'On Hold',
        'graduate' => 'Graduate',
        'drop out' => 'Drop Out',
        'released' => 'Released',
    ];

    /** Main Dispatcher for Academic Reports */
    public function build(string $type, array $filters): array
    {
        return match ($type) {
            'student-summary' => $this->buildStudentSummary($filters),
            'school-masterlist' => $this->buildSchoolMasterlist($filters),
            'section-capacity' => $this->buildSectionCapacity($filters),
            'incomplete-requirements' => $this->buildIncompleteRequirements($filters),
            'curriculum-checklist' => $this->buildCurriculumChecklist($filters),
            'enrollment-trend' => $this->buildEnrollmentTrend($filters),
            default => ['has_data' => false, 'empty_message' => 'Unknown academic report type.'],
        };
    }

    /** Main Dispatcher for CSV Formatting */
    public function toCsvBlocks(string $type, array $payload): array
    {
        return match ($type) {
            'student-summary' => $this->studentSummaryCsv($payload),
            'school-masterlist' => $this->schoolMasterlistCsv($payload),
            'section-capacity' => $this->sectionCapacityCsv($payload),
            'incomplete-requirements' => $this->incompleteRequirementsCsv($payload),
            'curriculum-checklist' => $this->curriculumChecklistCsv($payload),
            'enrollment-trend' => $this->enrollmentTrendCsv($payload),
            default => [],
        };
    }

    /** Formal Student Statistical Summary */
    private function buildStudentSummary(array $filters): array
    {
        $sy = $filters['school_year'];
        $reportType = $filters['report_type'];
        $term = $filters['term'] ?? 'all';
        $grade = $filters['grade_level'] ?? 'all';
        $strandId = $filters['strand_id'] ?? null;

        $query = Student::with(['profile', 'academic.strand', 'academic.section'])
            ->whereHas('academic', function ($q) use ($sy, $term, $grade, $strandId) {
                $q->where('school_year', $sy);
                if ($term !== 'all') {
                    $q->where('term', $term);
                }
                if ($grade !== 'all') {
                    $q->where('grade_level', $grade);
                }
                if (! empty($strandId)) {
                    $q->where('strand_id', $strandId);
                }
            });

        if ($reportType !== 'overview') {
            $query->where('status', $reportType);
        }

        $students = $query->get();

        if ($students->isEmpty()) {
            return [
                'has_data' => false,
                'empty_message' => 'No student records match the selected summary filters.',
            ];
        }

        $titleMap = [
            'overview' => 'All-Status Student Statistical Overview',
            'enrolled' => 'Official Enrollment Summary Report',
            'pending' => 'Pending Applications Summary Report',
            'on hold' => 'On-Hold Students Summary Report',
            'drop out' => 'Student Dropout Summary Report',
            'graduate' => 'Official Graduates Summary Report',
            'released' => 'Released / Transferred-Out Students Report',
        ];

        $total = $students->count();
        $maleCount = $students->filter(fn ($s) => $s->profile?->gender === 'Male')->count();
        $femaleCount = $students->filter(fn ($s) => $s->profile?->gender === 'Female')->count();
        $f2fCount = $students->filter(fn ($s) => $s->academic?->learning_modality === 'Face-to-Face')->count();
        $modularCount = $students->filter(fn ($s) => $s->academic?->learning_modality === 'Modular')->count();

        // Grade Level Breakdown
        $gradeBreakdown = [];
        foreach (['11', '12'] as $gl) {
            $subset = $students->filter(fn ($s) => (string) $s->academic?->grade_level === $gl);
            $gradeBreakdown[$gl] = $this->tallyStats($subset);
        }

        // Strand Breakdown
        $byStrand = [];
        $strands = Strand::orderBy('code')->get();
        foreach ($strands as $strand) {
            $subset = $students->filter(fn ($s) => $s->academic?->strand_id === $strand->id);
            if ($subset->isNotEmpty()) {
                $byStrand[$strand->code] = array_merge(
                    ['code' => $strand->code, 'description' => $strand->description],
                    $this->tallyStats($subset)
                );
            }
        }
        $noStrand = $students->filter(fn ($s) => empty($s->academic?->strand_id));
        if ($noStrand->isNotEmpty()) {
            $byStrand['UNASSIGNED'] = array_merge(
                ['code' => 'UNASSIGNED', 'description' => 'No Strand Assigned'],
                $this->tallyStats($noStrand)
            );
        }

        // Section Breakdown
        $bySection = [];
        $sections = Section::with('strand')->orderBy('grade_level')->orderBy('name')->get();
        foreach ($sections as $section) {
            $subset = $students->filter(fn ($s) => $s->academic?->section_id === $section->id);
            if ($subset->isNotEmpty()) {
                $bySection[] = array_merge([
                    'name' => $section->name,
                    'strand_code' => $section->strand?->code ?? 'N/A',
                    'grade_level' => $section->grade_level,
                ], $this->tallyStats($subset));
            }
        }
        $unassignedSec = $students->filter(fn ($s) => empty($s->academic?->section_id));
        if ($unassignedSec->isNotEmpty()) {
            $bySection[] = array_merge([
                'name' => 'UNASSIGNED SECTION',
                'strand_code' => 'MIXED',
                'grade_level' => 'N/A',
            ], $this->tallyStats($unassignedSec));
        }

        // Status Breakdown (populated when overview is selected)
        $byStatus = [];
        if ($reportType === 'overview') {
            foreach (self::STUDENT_STATUSES as $statusKey => $label) {
                $subset = $students->filter(fn ($s) => strtolower((string) $s->status) === $statusKey);
                $byStatus[$statusKey] = array_merge(['label' => $label], $this->tallyStats($subset));
            }
        }

        $strandCode = $strandId ? (Strand::find($strandId)?->code ?? 'Filtered') : 'All Strands';

        return [
            'has_data' => true,
            'report_title' => $titleMap[$reportType] ?? 'Formal Student Statistical Summary',
            'filter_summary' => "SY {$sy} | Term: ".strtoupper($term).' | Grade: '.strtoupper($grade)." | Strand: {$strandCode} | Type: ".strtoupper($reportType),
            'is_overview' => $reportType === 'overview',
            'kpis' => [
                ['label' => 'Grand Total', 'value' => $total, 'sub' => "SY {$sy}"],
                ['label' => 'Male Students', 'value' => $maleCount, 'sub' => $this->pct($maleCount, $total)],
                ['label' => 'Female Students', 'value' => $femaleCount, 'sub' => $this->pct($femaleCount, $total)],
                ['label' => 'Face-to-Face / Modular', 'value' => "{$f2fCount} / {$modularCount}", 'sub' => 'Learning Modality'],
            ],
            'totals' => [
                'total' => $total,
                'male' => $maleCount,
                'female' => $femaleCount,
                'f2f' => $f2fCount,
                'modular' => $modularCount,
                'grade_11' => $gradeBreakdown['11']['total'],
                'grade_12' => $gradeBreakdown['12']['total'],
            ],
            'grade_breakdown' => $gradeBreakdown,
            'by_strand' => $byStrand,
            'by_section' => $bySection,
            'by_status' => $byStatus,
        ];
    }

    /** Student Summary */
    private function studentSummaryCsv(array $payload): array
    {
        $headers = ['Category', 'Grade 11', 'Grade 12', 'Male', 'Female', 'Face-to-Face', 'Modular', 'Total'];
        $t = $payload['totals'];
        $blocks = [];

        // Grade Level
        $blocks[] = [
            'section_title' => 'I. BREAKDOWN BY GRADE LEVEL',
            'headers' => $headers,
            'rows' => [
                ['Grade 11', $payload['grade_breakdown']['11']['total'], 0, $payload['grade_breakdown']['11']['male'], $payload['grade_breakdown']['11']['female'], $payload['grade_breakdown']['11']['f2f'], $payload['grade_breakdown']['11']['modular'], $payload['grade_breakdown']['11']['total']],
                ['Grade 12', 0, $payload['grade_breakdown']['12']['total'], $payload['grade_breakdown']['12']['male'], $payload['grade_breakdown']['12']['female'], $payload['grade_breakdown']['12']['f2f'], $payload['grade_breakdown']['12']['modular'], $payload['grade_breakdown']['12']['total']],
            ],
            'totals' => ['GRAND TOTAL', $t['grade_11'], $t['grade_12'], $t['male'], $t['female'], $t['f2f'], $t['modular'], $t['total']],
        ];

        // Strand
        $strandRows = [];
        foreach ($payload['by_strand'] as $row) {
            $strandRows[] = [$row['code'], $row['grade_11'], $row['grade_12'], $row['male'], $row['female'], $row['f2f'], $row['modular'], $row['total']];
        }
        $blocks[] = [
            'section_title' => 'II. BREAKDOWN BY STRAND',
            'headers' => $headers,
            'rows' => $strandRows,
            'totals' => ['TOTAL', $t['grade_11'], $t['grade_12'], $t['male'], $t['female'], $t['f2f'], $t['modular'], $t['total']],
        ];

        // Section
        $sectionRows = [];
        foreach ($payload['by_section'] as $row) {
            $label = "{$row['name']} ({$row['strand_code']} - G{$row['grade_level']})";
            $sectionRows[] = [$label, $row['grade_11'], $row['grade_12'], $row['male'], $row['female'], $row['f2f'], $row['modular'], $row['total']];
        }
        $blocks[] = [
            'section_title' => 'III. BREAKDOWN BY SECTION',
            'headers' => $headers,
            'rows' => $sectionRows,
            'totals' => ['TOTAL', $t['grade_11'], $t['grade_12'], $t['male'], $t['female'], $t['f2f'], $t['modular'], $t['total']],
        ];

        // Status (if Overview)
        if (! empty($payload['by_status'])) {
            $statusRows = [];
            foreach ($payload['by_status'] as $row) {
                $statusRows[] = [$row['label'], $row['grade_11'], $row['grade_12'], $row['male'], $row['female'], $row['f2f'], $row['modular'], $row['total']];
            }
            $blocks[] = [
                'section_title' => 'IV. BREAKDOWN BY ENROLLMENT STATUS',
                'headers' => $headers,
                'rows' => $statusRows,
                'totals' => ['TOTAL', $t['grade_11'], $t['grade_12'], $t['male'], $t['female'], $t['f2f'], $t['modular'], $t['total']],
            ];
        }

        return $blocks;
    }

    /** Complete School-Wide Masterlist (Grouped / Flat LIS) */
    private function buildSchoolMasterlist(array $filters): array
    {
        $sy = $filters['school_year'];
        $layout = $filters['layout'];
        $term = $filters['term'] ?? 'all';
        $grade = $filters['grade_level'] ?? 'all';
        $strandId = $filters['strand_id'] ?? null;
        $status = $filters['status'] ?? 'all';
        $modality = $filters['learning_modality'] ?? 'all';

        $query = Student::with(['profile', 'academic.strand', 'academic.section', 'family'])
            ->whereHas('academic', function ($q) use ($sy, $term, $grade, $strandId, $modality) {
                $q->where('school_year', $sy);
                if ($term !== 'all') {
                    $q->where('term', $term);
                }
                if ($grade !== 'all') {
                    $q->where('grade_level', $grade);
                }
                if (! empty($strandId)) {
                    $q->where('strand_id', $strandId);
                }
                if ($modality !== 'all') {
                    $q->where('learning_modality', $modality);
                }
            });

        if ($status !== 'all') {
            $query->where('status', $status);
        }

        $students = $query->get();

        if ($students->isEmpty()) {
            return [
                'has_data' => false,
                'empty_message' => 'No students found for the masterlist with the selected filters.',
            ];
        }

        $mapped = $students->map(function ($s) {
            $dob = $s->profile?->date_of_birth;
            $age = $dob ? Carbon::parse($dob)->age : null;

            return [
                'student_number' => $s->student_number ?? 'N/A',
                'lrn' => $s->lrn ?? 'N/A',
                'last_name' => $s->last_name ?? '',
                'first_name' => $s->first_name ?? '',
                'middle_name' => $s->middle_name ?? '',
                'suffix' => $s->suffix ?? '',
                'full_name' => $this->formatStudentFullName($s),
                'date_of_birth' => $dob ? Carbon::parse($dob)->format('Y-m-d') : 'N/A',
                'age' => $age ?? 'N/A',
                'gender' => $s->profile?->gender ?? 'N/A',
                'place_of_birth' => $s->profile?->place_of_birth ?? 'N/A',
                'citizenship' => $s->profile?->citizenship ?? 'N/A',
                'civil_status' => $s->profile?->civil_status ?? 'N/A',
                'religion' => $s->profile?->religion ?? 'N/A',
                'home_address' => $s->profile?->home_address ?? 'N/A',
                'provincial_address' => $s->profile?->provincial_address ?? 'N/A',
                'email' => $s->email ?? 'N/A',
                'contact_number' => $s->contact_number ?? 'N/A',
                'current_school_attended' => $s->academic?->current_school_attended ?? 'N/A',
                'strand_code' => $s->academic?->strand?->code ?? 'N/A',
                'section_name' => $s->academic?->section?->name ?? 'UNASSIGNED SECTION',
                'grade_level' => $s->academic?->grade_level ?? 'N/A',
                'term' => $s->academic?->term ?? 'N/A',
                'school_year' => $s->academic?->school_year ?? 'N/A',
                'learning_modality' => $s->academic?->learning_modality ?? 'N/A',
                'general_average' => $s->academic?->general_average ?? 'N/A',
                'employer_name' => $s->family?->employer_name ?? 'N/A',
                'employer_contact' => $s->family?->employer_contact ?? 'N/A',
                'father_name' => $s->family?->father_name ?? 'N/A',
                'father_occupation' => $s->family?->father_occupation ?? 'N/A',
                'father_contact' => $s->family?->father_contact ?? 'N/A',
                'mother_name' => $s->family?->mother_name ?? 'N/A',
                'mother_occupation' => $s->family?->mother_occupation ?? 'N/A',
                'mother_contact' => $s->family?->mother_contact ?? 'N/A',
                'guardian_name' => $s->family?->guardian_name ?? 'N/A',
                'guardian_occupation' => $s->family?->guardian_occupation ?? 'N/A',
                'guardian_contact' => $s->family?->guardian_contact ?? 'N/A',
                'status' => strtoupper((string) $s->status),
                'released_by' => $s->released_by ?? 'N/A',
                'released_at' => $s->released_at ? $s->released_at->format('Y-m-d h:i A') : 'N/A',
            ];
        });

        // Male first, then alphabetical by Last Name & First Name
        $sortFn = function (Collection $col) {
            return $col->sortBy(function ($row) {
                $genderRank = $row['gender'] === 'Male' ? '0' : '1';

                return $genderRank.'|'.strtolower($row['last_name']).'|'.strtolower($row['first_name']);
            })->values();
        };

        $grouped = $mapped->groupBy('section_name')
            ->sortKeysUsing(function ($a, $b) {
                if ($a === 'UNASSIGNED SECTION') {
                    return 1;
                }
                if ($b === 'UNASSIGNED SECTION') {
                    return -1;
                }

                return strcasecmp($a, $b);
            })
            ->map(fn ($group) => $sortFn($group))
            ->toArray();

        $flat = $sortFn($mapped)->toArray();

        $total = $mapped->count();
        $males = $mapped->where('gender', 'Male')->count();
        $females = $mapped->where('gender', 'Female')->count();
        $strandLabel = $strandId ? (Strand::find($strandId)?->code ?? 'Filtered') : 'All Strands';

        return [
            'has_data' => true,
            'report_title' => $layout === 'grouped'
                ? 'Complete School-Wide Masterlist (Grouped by Section)'
                : 'Complete School-Wide Masterlist (Flat LIS Format)',
            'filter_summary' => "SY {$sy} | Term: ".strtoupper($term).' | Grade: '.strtoupper($grade)." | Strand: {$strandLabel} | Status: ".strtoupper($status)." | Modality: {$modality}",
            'layout' => $layout,
            'kpis' => [
                ['label' => 'Total Students', 'value' => $total],
                ['label' => 'Male', 'value' => $males, 'sub' => $this->pct($males, $total)],
                ['label' => 'Female', 'value' => $females, 'sub' => $this->pct($females, $total)],
                ['label' => 'Sections Covered', 'value' => count($grouped)],
            ],
            'grouped_students' => $grouped,
            'flat_students' => $flat,
        ];
    }

    /** Master List */
    private function schoolMasterlistCsv(array $payload): array
    {
        $headers = [
            'No.', 'Student Number', 'LRN', 'Last Name', 'First Name', 'Middle Name', 'Suffix',
            'Date of Birth', 'Age', 'Gender', 'Place of Birth', 'Citizenship', 'Civil Status', 'Religion',
            'Home Address', 'Provincial Address', 'Email', 'Contact Number',
            'Current School Attended', 'Strand', 'Section', 'Grade Level', 'Term', 'School Year',
            'Learning Modality', 'General Average',
            'Employer Name', 'Employer Contact',
            'Father Name', 'Father Occupation', 'Father Contact',
            'Mother Name', 'Mother Occupation', 'Mother Contact',
            'Guardian Name', 'Guardian Occupation', 'Guardian Contact',
            'Status', 'Released By', 'Released At',
        ];

        $mapRow = fn (int $idx, array $r) => [
            $idx, $r['student_number'], $r['lrn'], $r['last_name'], $r['first_name'], $r['middle_name'], $r['suffix'],
            $r['date_of_birth'], $r['age'], $r['gender'], $r['place_of_birth'], $r['citizenship'], $r['civil_status'], $r['religion'],
            $r['home_address'], $r['provincial_address'], $r['email'], $r['contact_number'],
            $r['current_school_attended'], $r['strand_code'], $r['section_name'], $r['grade_level'], $r['term'], $r['school_year'],
            $r['learning_modality'], $r['general_average'],
            $r['employer_name'], $r['employer_contact'],
            $r['father_name'], $r['father_occupation'], $r['father_contact'],
            $r['mother_name'], $r['mother_occupation'], $r['mother_contact'],
            $r['guardian_name'], $r['guardian_occupation'], $r['guardian_contact'],
            $r['status'], $r['released_by'], $r['released_at'],
        ];

        if ($payload['layout'] === 'flat') {
            $rows = [];
            foreach ($payload['flat_students'] as $i => $student) {
                $rows[] = $mapRow($i + 1, $student);
            }

            return [[
                'section_title' => 'COMPLETE SCHOOL-WIDE MASTERLIST (FLAT LIS FORMAT)',
                'headers' => $headers,
                'rows' => $rows,
                'totals' => ['TOTAL STUDENTS', count($rows)],
            ]];
        }

        $blocks = [];
        foreach ($payload['grouped_students'] as $sectionName => $students) {
            $rows = [];
            foreach ($students as $i => $student) {
                $rows[] = $mapRow($i + 1, $student);
            }
            $blocks[] = [
                'section_title' => "SECTION: {$sectionName} (Total: ".count($rows).')',
                'headers' => $headers,
                'rows' => $rows,
                'totals' => ["SUBTOTAL ({$sectionName})", count($rows)],
            ];
        }

        return $blocks;
    }

    /** Section Capacity & Slot Utilization */
    private function buildSectionCapacity(array $filters): array
    {
        $grade = $filters['grade_level'] ?? 'all';
        $strandId = $filters['strand_id'] ?? null;
        $slotStatus = $filters['slot_status'] ?? 'all';

        $setting = EnrollmentSetting::latest()->first();
        $activeSy = $setting?->school_year ?? 'N/A';
        $activeTerm = $setting?->term ?? 'N/A';

        $query = Section::with([
            'strand',
            'students' => function ($q) {
                $q->where('students.status', 'enrolled')->with(['profile', 'academic']);
            },
        ])->orderBy('grade_level')->orderBy('name');

        if ($grade !== 'all') {
            $query->where('grade_level', $grade);
        }
        if (! empty($strandId)) {
            $query->where('strand_id', $strandId);
        }

        $sections = $query->get();

        $rows = $sections->map(function ($section) use ($activeSy, $activeTerm) {
            $enrolledStudents = $section->students;
            $enrolled = $enrolledStudents->count();
            $capacity = (int) $section->capacity;
            $remaining = max(0, $capacity - $enrolled);
            $utilization = $capacity > 0 ? round(($enrolled / $capacity) * 100, 1) : 0.0;

            if ($utilization >= 100) {
                $tag = 'Full';
                $tagKey = 'full';
            } elseif ($utilization >= 85) {
                $tag = 'Near Full';
                $tagKey = 'near_full';
            } else {
                $tag = 'Open';
                $tagKey = 'open';
            }

            return [
                'name' => $section->name,
                'strand_code' => $section->strand?->code ?? 'N/A',
                'grade_level' => $section->grade_level,
                'capacity' => $capacity,
                'enrolled' => $enrolled,
                'remaining' => $remaining,
                'utilization' => $utilization,
                'status_label' => $tag,
                'status_key' => $tagKey,
                'school_year' => $activeSy,
                'term' => $activeTerm,
                'male' => $enrolledStudents->filter(fn ($s) => $s->profile?->gender === 'Male')->count(),
                'female' => $enrolledStudents->filter(fn ($s) => $s->profile?->gender === 'Female')->count(),
                'f2f' => $enrolledStudents->filter(fn ($s) => $s->academic?->learning_modality === 'Face-to-Face')->count(),
                'modular' => $enrolledStudents->filter(fn ($s) => $s->academic?->learning_modality === 'Modular')->count(),
            ];
        });

        if ($slotStatus !== 'all') {
            $rows = $rows->where('status_key', $slotStatus)->values();
        }

        if ($rows->isEmpty()) {
            return [
                'has_data' => false,
                'empty_message' => 'No sections match the selected capacity filters.',
            ];
        }

        $totalSections = $rows->count();
        $totalCapacity = $rows->sum('capacity');
        $totalEnrolled = $rows->sum('enrolled');
        $totalRemaining = $rows->sum('remaining');
        $overallPct = $totalCapacity > 0 ? round(($totalEnrolled / $totalCapacity) * 100, 1) : 0.0;
        $strandLabel = $strandId ? (Strand::find($strandId)?->code ?? 'Filtered') : 'All Strands';

        return [
            'has_data' => true,
            'filter_summary' => "Active SY: {$activeSy} ({$activeTerm} Term) | Grade: ".strtoupper($grade)." | Strand: {$strandLabel} | Slot Status: ".strtoupper($slotStatus),
            'kpis' => [
                ['label' => 'Total Sections', 'value' => $totalSections],
                ['label' => 'Total Max Capacity', 'value' => $totalCapacity],
                ['label' => 'Total Enrolled', 'value' => $totalEnrolled, 'sub' => "{$totalRemaining} slots left"],
                ['label' => 'Overall Utilization', 'value' => "{$overallPct}%"],
            ],
            'rows' => $rows->toArray(),
            'totals' => [
                'capacity' => $totalCapacity,
                'enrolled' => $totalEnrolled,
                'remaining' => $totalRemaining,
                'utilization' => $overallPct,
                'male' => $rows->sum('male'),
                'female' => $rows->sum('female'),
                'f2f' => $rows->sum('f2f'),
                'modular' => $rows->sum('modular'),
            ],
        ];
    }

    /** Sections */
    private function sectionCapacityCsv(array $payload): array
    {
        $headers = [
            'Section Name', 'Strand', 'Grade Level', 'School Year', 'Term',
            'Capacity', 'Enrolled', 'Remaining Slots', '% Full', 'Status',
            'Male', 'Female', 'Face-to-Face', 'Modular',
        ];

        $rows = array_map(fn ($r) => [
            $r['name'], $r['strand_code'], $r['grade_level'], $r['school_year'], $r['term'],
            $r['capacity'], $r['enrolled'], $r['remaining'], $r['utilization'].'%', $r['status_label'],
            $r['male'], $r['female'], $r['f2f'], $r['modular'],
        ], $payload['rows']);

        $t = $payload['totals'];

        return [[
            'section_title' => 'SECTION CAPACITY & SLOT UTILIZATION',
            'headers' => $headers,
            'rows' => $rows,
            'totals' => [
                'TOTAL', '', '', '', '',
                $t['capacity'], $t['enrolled'], $t['remaining'], $t['utilization'].'%', '',
                $t['male'], $t['female'], $t['f2f'], $t['modular'],
            ],
        ]];
    }

    /** Incomplete Requirements / Deficiency Report */
    private function buildIncompleteRequirements(array $filters): array
    {
        $sy = $filters['school_year'];
        $checkMode = $filters['check_mode'];
        $grade = $filters['grade_level'] ?? 'all';
        $strandId = $filters['strand_id'] ?? null;
        $sectionId = $filters['section_id'] ?? null;
        $status = $filters['status'] ?? 'all';
        $missingDoc = $filters['missing_doc'] ?? 'all';

        $query = Student::with(['academic.strand', 'academic.section', 'family', 'requirement'])
            ->whereHas('academic', function ($q) use ($sy, $grade, $strandId, $sectionId) {
                $q->where('school_year', $sy);
                if ($grade !== 'all') {
                    $q->where('grade_level', $grade);
                }
                if (! empty($strandId)) {
                    $q->where('strand_id', $strandId);
                }
                if (! empty($sectionId)) {
                    $q->where('section_id', $sectionId);
                }
            });

        if ($status !== 'all') {
            $query->where('status', $status);
        }

        $students = $query->orderBy('last_name')->orderBy('first_name')->get();

        if ($students->isEmpty()) {
            return [
                'has_data' => false,
                'empty_message' => 'No student records found to audit for the selected filters.',
            ];
        }

        $totalAudited = $students->count();
        $completeCount = 0;
        $missingDocTally = array_fill_keys(array_keys(self::HARD_COPY_DOCS), 0);
        $deficientRows = [];

        foreach ($students as $student) {
            $req = $student->requirement;
            $hardCopies = is_array($req?->hard_copies) ? $req->hard_copies : [];
            $studentGrade = (string) ($student->academic?->grade_level ?? '');

            $missingDigital = [];
            $missingHard = [];
            $submittedHardLabels = [];
            $digitalStatusMap = [];

            // 1. Audit 6 Digital Uploads
            foreach (self::DIGITAL_DOCS as $dbKey => $label) {
                $hasDigital = ! empty($req?->$dbKey);
                $digitalStatusMap[$dbKey] = $hasDigital ? 'Submitted' : 'Missing';

                if (! $hasDigital) {
                    $missingDigital[$dbKey] = $label;
                }
            }

            // Audit 8 Hard Copy Checkboxes (SAF G12 applies to Grade 12 only)
            foreach (self::HARD_COPY_DOCS as $canonicalKey => $meta) {
                if ($meta['grade_only'] !== null && $studentGrade !== $meta['grade_only']) {
                    continue;
                }

                $hasHard = $this->isHardCopySubmitted($hardCopies, $meta['key'], $canonicalKey);

                if ($hasHard) {
                    $submittedHardLabels[] = $meta['label'];
                } else {
                    $missingHard[$canonicalKey] = $meta['label'];
                }

                $isDigitalMissing = array_key_exists($canonicalKey, self::DIGITAL_DOCS)
                    && isset($missingDigital[$canonicalKey]);

                $isMissingForMode = match ($checkMode) {
                    'digital' => $isDigitalMissing,
                    'hard_copy' => ! $hasHard,
                    default => ($isDigitalMissing || ! $hasHard),
                };

                if ($isMissingForMode) {
                    $missingDocTally[$canonicalKey]++;
                }
            }

            $isDeficient = match ($checkMode) {
                'digital' => count($missingDigital) > 0,
                'hard_copy' => count($missingHard) > 0,
                default => (count($missingDigital) > 0 || count($missingHard) > 0),
            };

            if (! $isDeficient) {
                $completeCount++;

                continue;
            }

            if ($missingDoc !== 'all') {
                $matchesDoc = match ($checkMode) {
                    'digital' => isset($missingDigital[$missingDoc]),
                    'hard_copy' => isset($missingHard[$missingDoc]),
                    default => (isset($missingDigital[$missingDoc]) || isset($missingHard[$missingDoc])),
                };

                if (! $matchesDoc) {
                    continue;
                }
            }

            $deficientRows[] = [
                'student_number' => $student->student_number ?? 'N/A',
                'lrn' => $student->lrn ?? 'N/A',
                'full_name' => $this->formatStudentFullName($student),
                'grade_level' => $studentGrade ?: 'N/A',
                'strand_code' => $student->academic?->strand?->code ?? 'N/A',
                'section_name' => $student->academic?->section?->name ?? 'TBA',
                'status' => strtoupper((string) $student->status),
                'contact_number' => $student->contact_number ?? 'N/A',
                'guardian_name' => $student->family?->guardian_name ?? 'N/A',
                'guardian_contact' => $student->family?->guardian_contact ?? 'N/A',
                'missing_digital' => empty($missingDigital) ? 'None' : implode(', ', $missingDigital),
                'missing_hard_copies' => empty($missingHard) ? 'None' : implode(', ', $missingHard),
                'missing_digital_count' => count($missingDigital),
                'hard_copies_submitted' => empty($submittedHardLabels) ? 'None' : implode(', ', $submittedHardLabels),
                'doc_status' => $digitalStatusMap,
            ];
        }

        if (empty($deficientRows)) {
            return [
                'has_data' => false,
                'empty_message' => 'All matched students have complete requirements for the selected check mode.',
            ];
        }

        arsort($missingDocTally);
        $topMissingKey = array_key_first($missingDocTally);
        $topMissingLabel = ($topMissingKey && $missingDocTally[$topMissingKey] > 0)
            ? self::HARD_COPY_DOCS[$topMissingKey]['label']." ({$missingDocTally[$topMissingKey]})"
            : 'None';

        $modeLabel = match ($checkMode) {
            'digital' => 'Digital Uploads Only',
            'hard_copy' => 'Hard Copies Only',
            default => 'Digital & Hard Copies',
        };

        return [
            'has_data' => true,
            'filter_summary' => "SY {$sy} | Mode: {$modeLabel} | Grade: ".strtoupper($grade).' | Status: '.strtoupper($status).' | Doc Filter: '.strtoupper($missingDoc),
            'kpis' => [
                ['label' => 'Total Audited', 'value' => $totalAudited],
                ['label' => 'Complete Reqs', 'value' => $completeCount],
                ['label' => 'With Deficiencies', 'value' => count($deficientRows)],
                ['label' => 'Most Missing Doc', 'value' => $topMissingLabel],
            ],
            'rows' => $deficientRows,
        ];
    }

    /** Incomplete Requirements */
    private function incompleteRequirementsCsv(array $payload): array
    {
        $headers = [
            'Student Number', 'LRN', 'Full Name', 'Grade Level', 'Strand', 'Section', 'Status',
            'Contact Number', 'Guardian Name', 'Guardian Contact',
            'PSA', 'Form 137', 'Good Moral', 'Diploma', 'Form 138', 'Photo 2x2',
            'Missing Digital Count', 'Missing Hard Copies', 'Hard Copies Submitted',
        ];

        $rows = array_map(fn ($r) => [
            $r['student_number'], $r['lrn'], $r['full_name'], $r['grade_level'], $r['strand_code'], $r['section_name'], $r['status'],
            $r['contact_number'], $r['guardian_name'], $r['guardian_contact'],
            $r['doc_status']['psa'], $r['doc_status']['form_137'], $r['doc_status']['good_moral'],
            $r['doc_status']['diploma'], $r['doc_status']['form_138'], $r['doc_status']['photo_2x2'],
            $r['missing_digital_count'], $r['missing_hard_copies'], $r['hard_copies_submitted'],
        ], $payload['rows']);

        return [[
            'section_title' => 'INCOMPLETE REQUIREMENTS & DEFICIENCY LIST',
            'headers' => $headers,
            'rows' => $rows,
            'totals' => ['TOTAL DEFICIENT STUDENTS', count($rows)],
        ]];
    }

    /** Curriculum / Subject Offering Checklist */
    private function buildCurriculumChecklist(array $filters): array
    {
        $strandFilter = $filters['strand_id'] ?? 'all';
        $grade = $filters['grade_level'] ?? 'all';
        $term = $filters['term'] ?? 'all';

        $query = Subject::with('strand')
            ->orderBy('grade_level')
            ->orderBy('term')
            ->orderBy('code');

        if ($strandFilter === 'core') {
            $query->whereNull('strand_id');
        } elseif (! empty($strandFilter) && $strandFilter !== 'all') {
            $query->where('strand_id', $strandFilter);
        }

        if ($grade !== 'all') {
            $query->where('grade_level', $grade);
        }
        if ($term !== 'all') {
            $query->where('term', $term);
        }

        $subjects = $query->get();

        if ($subjects->isEmpty()) {
            return [
                'has_data' => false,
                'empty_message' => 'No subjects found matching the selected curriculum filters.',
            ];
        }

        // Group by Strand (Core / Shared first, then Strand codes A-Z)
        $grouped = $subjects->groupBy(fn ($sub) => $sub->strand ? $sub->strand->code : 'CORE / SHARED SUBJECTS')
            ->sortKeysUsing(function ($a, $b) {
                if ($a === 'CORE / SHARED SUBJECTS') {
                    return -1;
                }
                if ($b === 'CORE / SHARED SUBJECTS') {
                    return 1;
                }

                return strcasecmp($a, $b);
            })
            ->map(function (Collection $group, $strandCode) {
                $first = $group->first();

                return [
                    'strand_code' => $strandCode,
                    'strand_description' => $first->strand?->description ?? 'General / Core Subjects across all strands',
                    'subjects' => $group->map(fn ($sub) => [
                        'code' => $sub->code,
                        'description' => $sub->description,
                        'grade_level' => $sub->grade_level,
                        'term' => $sub->term,
                    ])->values()->toArray(),
                ];
            })
            ->values()
            ->toArray();

        $total = $subjects->count();
        $g11 = $subjects->where('grade_level', '11')->count();
        $g12 = $subjects->where('grade_level', '12')->count();
        $strandLabel = match ($strandFilter) {
            'all', '' => 'All Strands',
            'core' => 'Core / Shared Only',
            default => Strand::find($strandFilter)?->code ?? 'Filtered',
        };

        return [
            'has_data' => true,
            'filter_summary' => "Strand: {$strandLabel} | Grade: ".strtoupper($grade).' | Term: '.strtoupper($term),
            'kpis' => [
                ['label' => 'Total Subjects', 'value' => $total],
                ['label' => 'Strand Groups', 'value' => count($grouped)],
                ['label' => 'Grade 11', 'value' => $g11],
                ['label' => 'Grade 12', 'value' => $g12],
            ],
            'groups' => $grouped,
        ];
    }

    /** Subjects */
    private function curriculumChecklistCsv(array $payload): array
    {
        $headers = ['Strand Code', 'Strand Description', 'Grade Level', 'Term', 'Subject Code', 'Subject Description'];
        $rows = [];

        foreach ($payload['groups'] as $group) {
            foreach ($group['subjects'] as $sub) {
                $rows[] = [
                    $group['strand_code'],
                    $group['strand_description'],
                    $sub['grade_level'],
                    $sub['term'],
                    $sub['code'],
                    $sub['description'],
                ];
            }
        }

        return [[
            'section_title' => 'CURRICULUM & SUBJECT OFFERING CHECKLIST',
            'headers' => $headers,
            'rows' => $rows,
            'totals' => ['TOTAL SUBJECTS', count($rows)],
        ]];
    }

    /** Enrollment Trend & Academic Profile Report */
    private function buildEnrollmentTrend(array $filters): array
    {
        $sy = $filters['school_year'];
        $startDate = Carbon::parse($filters['start_date'])->startOfDay();
        $endDate = Carbon::parse($filters['end_date'])->endOfDay();
        $grouping = $filters['grouping'];
        $grade = $filters['grade_level'] ?? 'all';
        $strandId = $filters['strand_id'] ?? null;

        $query = Student::with(['academic.strand'])
            ->whereBetween('created_at', [$startDate, $endDate])
            ->whereHas('academic', function ($q) use ($sy, $grade, $strandId) {
                $q->where('school_year', $sy);
                if ($grade !== 'all') {
                    $q->where('grade_level', $grade);
                }
                if (! empty($strandId)) {
                    $q->where('strand_id', $strandId);
                }
            })
            ->orderBy('created_at');

        $students = $query->get();

        if ($students->isEmpty()) {
            return [
                'has_data' => false,
                'empty_message' => 'No enrollment intake records found within the selected date range and filters.',
            ];
        }

        // Daily / Weekly Intake Trend
        $groupedPeriods = $students->groupBy(function ($s) use ($grouping) {
            if ($grouping === 'weekly') {
                return $s->created_at->copy()->startOfWeek()->format('Y-m-d');
            }

            return $s->created_at->format('Y-m-d');
        })->sortKeys();

        $trendRows = [];
        $cumulative = 0;

        foreach ($groupedPeriods as $key => $subset) {
            $newApps = $subset->count();
            $enrolled = $subset->filter(fn ($s) => strtolower((string) $s->status) === 'enrolled')->count();
            $cumulative += $newApps;

            $periodLabel = $grouping === 'weekly'
                ? Carbon::parse($key)->format('M d').' - '.Carbon::parse($key)->endOfWeek()->format('M d, Y')
                : Carbon::parse($key)->format('M d, Y');

            $trendRows[] = [
                'period' => $periodLabel,
                'new_applications' => $newApps,
                'officially_enrolled' => $enrolled,
                'cumulative_total' => $cumulative,
            ];
        }

        // Top Feeder JHS Schools
        $total = $students->count();
        $feederSchools = $students->groupBy(function ($s) {
            $school = trim((string) ($s->academic?->current_school_attended ?? ''));

            return $school !== '' ? strtoupper($school) : 'NOT SPECIFIED';
        })
            ->map(function (Collection $subset, $schoolName) use ($total) {
                $count = $subset->count();

                return [
                    'school_name' => $schoolName,
                    'count' => $count,
                    'share' => round(($count / $total) * 100, 1),
                ];
            })
            ->sortByDesc('count')
            ->values()
            ->toArray();

        // General Average Distribution + Average GWA per Strand
        $brackets = [
            '95 - 100 (With Highest Honors)' => 0,
            '90 - 94.99 (With High / Honors)' => 0,
            '85 - 89.99 (Very Satisfactory)' => 0,
            '80 - 84.99 (Satisfactory)' => 0,
            '75 - 79.99 (Fairly Satisfactory)' => 0,
            'No Grade Recorded' => 0,
        ];

        $validGwas = [];
        foreach ($students as $s) {
            $gwa = $s->academic?->general_average;
            if ($gwa === null || $gwa === '') {
                $brackets['No Grade Recorded']++;

                continue;
            }
            $val = (float) $gwa;
            $validGwas[] = $val;

            if ($val >= 95) {
                $brackets['95 - 100 (With Highest Honors)']++;
            } elseif ($val >= 90) {
                $brackets['90 - 94.99 (With High / Honors)']++;
            } elseif ($val >= 85) {
                $brackets['85 - 89.99 (Very Satisfactory)']++;
            } elseif ($val >= 80) {
                $brackets['80 - 84.99 (Satisfactory)']++;
            } else {
                $brackets['75 - 79.99 (Fairly Satisfactory)']++;
            }
        }

        $gwaBrackets = [];
        foreach ($brackets as $label => $count) {
            $gwaBrackets[] = [
                'bracket' => $label,
                'count' => $count,
                'share' => round(($count / $total) * 100, 1),
            ];
        }

        $strandGwa = $students->groupBy(fn ($s) => $s->academic?->strand?->code ?? 'UNASSIGNED')
            ->sortKeys()
            ->map(function (Collection $subset, $code) {
                $scores = $subset->pluck('academic.general_average')->filter(fn ($v) => $v !== null && $v !== '')->map(fn ($v) => (float) $v);

                return [
                    'strand_code' => $code,
                    'student_count' => $subset->count(),
                    'graded_count' => $scores->count(),
                    'average_gwa' => $scores->isNotEmpty() ? round($scores->avg(), 2) : 'N/A',
                ];
            })
            ->values()
            ->toArray();

        $overallGwa = count($validGwas) > 0 ? round(array_sum($validGwas) / count($validGwas), 2) : 'N/A';
        $totalEnrolled = $students->filter(fn ($s) => strtolower((string) $s->status) === 'enrolled')->count();
        $strandLabel = $strandId ? (Strand::find($strandId)?->code ?? 'Filtered') : 'All Strands';

        return [
            'has_data' => true,
            'filter_summary' => "SY {$sy} | {$filters['start_date']} to {$filters['end_date']} (".ucfirst($grouping).') | Grade: '.strtoupper($grade)." | Strand: {$strandLabel}",
            'kpis' => [
                ['label' => 'Total Intake', 'value' => $total],
                ['label' => 'Officially Enrolled', 'value' => $totalEnrolled, 'sub' => $this->pct($totalEnrolled, $total)],
                ['label' => 'Feeder Schools', 'value' => count($feederSchools)],
                ['label' => 'Overall Avg GWA', 'value' => $overallGwa],
            ],
            'trend_rows' => $trendRows,
            'feeder_schools' => $feederSchools,
            'gwa_brackets' => $gwaBrackets,
            'strand_gwa' => $strandGwa,
            'totals' => [
                'applications' => $total,
                'enrolled' => $totalEnrolled,
            ],
        ];
    }

    /** Enrollment Trend */
    private function enrollmentTrendCsv(array $payload): array
    {
        return [
            [
                'section_title' => 'PART 1: ENROLLMENT INTAKE TREND',
                'headers' => ['Period', 'New Applications', 'Officially Enrolled', 'Cumulative Total'],
                'rows' => array_map(fn ($r) => [$r['period'], $r['new_applications'], $r['officially_enrolled'], $r['cumulative_total']], $payload['trend_rows']),
                'totals' => ['TOTAL', $payload['totals']['applications'], $payload['totals']['enrolled'], $payload['totals']['applications']],
            ],
            [
                'section_title' => 'PART 2: FEEDER JUNIOR HIGH SCHOOLS',
                'headers' => ['School Name', 'Student Count', '% Share'],
                'rows' => array_map(fn ($r) => [$r['school_name'], $r['count'], $r['share'].'%'], $payload['feeder_schools']),
                'totals' => ['TOTAL', $payload['totals']['applications'], '100%'],
            ],
            [
                'section_title' => 'PART 3A: GENERAL AVERAGE DISTRIBUTION',
                'headers' => ['General Average Bracket', 'Student Count', '% Share'],
                'rows' => array_map(fn ($r) => [$r['bracket'], $r['count'], $r['share'].'%'], $payload['gwa_brackets']),
                'totals' => ['TOTAL', $payload['totals']['applications'], '100%'],
            ],
            [
                'section_title' => 'PART 3B: AVERAGE GWA PER STRAND',
                'headers' => ['Strand Code', 'Total Students', 'With Recorded Grade', 'Average GWA'],
                'rows' => array_map(fn ($r) => [$r['strand_code'], $r['student_count'], $r['graded_count'], $r['average_gwa']], $payload['strand_gwa']),
            ],
        ];
    }

    /** Shared Private Helpers */
    private function tallyStats(Collection $subset): array
    {
        return [
            'grade_11' => $subset->filter(fn ($s) => (string) $s->academic?->grade_level === '11')->count(),
            'grade_12' => $subset->filter(fn ($s) => (string) $s->academic?->grade_level === '12')->count(),
            'male' => $subset->filter(fn ($s) => $s->profile?->gender === 'Male')->count(),
            'female' => $subset->filter(fn ($s) => $s->profile?->gender === 'Female')->count(),
            'f2f' => $subset->filter(fn ($s) => $s->academic?->learning_modality === 'Face-to-Face')->count(),
            'modular' => $subset->filter(fn ($s) => $s->academic?->learning_modality === 'Modular')->count(),
            'total' => $subset->count(),
        ];
    }

    /** Requirements Hard Copies */
    private function isHardCopySubmitted(array $hardCopies, string $frontendKey, string $canonicalKey): bool
    {
        if (array_key_exists($frontendKey, $hardCopies)) {
            return filter_var($hardCopies[$frontendKey], FILTER_VALIDATE_BOOLEAN);
        }

        if (array_key_exists($canonicalKey, $hardCopies)) {
            return filter_var($hardCopies[$canonicalKey], FILTER_VALIDATE_BOOLEAN);
        }

        return in_array($frontendKey, $hardCopies, true) || in_array($canonicalKey, $hardCopies, true);
    }

    /** Student Fullname */
    private function formatStudentFullName($student): string
    {
        $middleInitial = ! empty($student->middle_name)
            ? ' '.strtoupper(substr(trim($student->middle_name), 0, 1)).'.'
            : '';
        $suffix = ! empty($student->suffix) ? ' '.trim($student->suffix) : '';

        return strtoupper(trim("{$student->last_name}, {$student->first_name}{$middleInitial}{$suffix}"));
    }

    private function pct(int $part, int $whole): string
    {
        if ($whole <= 0) {
            return '0%';
        }

        return round(($part / $whole) * 100, 1).'%';
    }
}
