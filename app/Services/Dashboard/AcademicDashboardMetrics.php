<?php

namespace App\Services\Dashboard;

use App\Models\ActivityLog;
use App\Models\Strand;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class AcademicDashboardMetrics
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

    public function build(User $authUser, array $filters, Carbon $startDb, Carbon $endDb, string $displayTz): array
    {
        $studentStats = $this->getStudentAggregates($filters);
        $requestStats = $this->getDocumentRequestMetrics($startDb, $endDb);
        $sectionMetrics = $this->getSectionUtilization($filters);
        $requirementStats = $this->getRequirementsCompliance($filters);
        $enrolledPerStrand = $this->getEnrolledPerStrand($filters, $studentStats['enrolled']);

        $totalStudents = $studentStats['total'];
        $enrolledCount = $studentStats['enrolled'];
        $allCriticalSections = array_values(
            array_filter($sectionMetrics['sections'], fn ($s) => $s['utilization_pct'] >= 85.0)
        );

        return [
            'kpis' => [
                'total_students_in_scope' => $totalStudents,
                'enrolled' => [
                    'count' => $enrolledCount,
                    'rate_pct' => $this->safePercent($enrolledCount, $totalStudents),
                    'g11' => $studentStats['g11_enrolled'],
                    'g12' => $studentStats['g12_enrolled'],
                ],
                'pending_applications' => [
                    'pending' => $studentStats['pending'],
                    'on_hold' => $studentStats['on_hold'],
                ],
                'document_requests' => $requestStats,
                'section_capacity' => $sectionMetrics['summary'],
                'requirements_compliance' => $requirementStats,
                'demographics' => [
                    'male' => $studentStats['male_enrolled'],
                    'female' => $studentStats['female_enrolled'],
                    'f2f' => $studentStats['f2f_enrolled'],
                    'modular' => $studentStats['modular_enrolled'],
                ],
            ],
            'charts' => [
                'enrolled_per_strand' => $enrolledPerStrand,
                'status_breakdown' => [
                    ['status' => 'enrolled', 'label' => 'Officially Enrolled', 'count' => $studentStats['enrolled']],
                    ['status' => 'pending', 'label' => 'Pending', 'count' => $studentStats['pending']],
                    ['status' => 'on hold', 'label' => 'On Hold', 'count' => $studentStats['on_hold']],
                    ['status' => 'graduate', 'label' => 'Graduate', 'count' => $studentStats['graduate']],
                    ['status' => 'drop out', 'label' => 'Drop Out', 'count' => $studentStats['drop_out']],
                    ['status' => 'released', 'label' => 'Released', 'count' => $studentStats['released']],
                ],
                'section_utilization' => $sectionMetrics['sections'],
            ],
            'queues' => [
                'pending_students' => $this->getPendingStudentsQueue($filters, $displayTz),
                'pending_requests' => $this->getPendingRequestsQueue($displayTz),
                'critical_sections' => array_slice($allCriticalSections, 0, 5),
                'totals' => [
                    'pending_students' => $studentStats['pending'],
                    'pending_requests' => $requestStats['pending_backlog'],
                    'critical_sections' => count($allCriticalSections),
                ],
            ],
            'recent_activity' => $this->getRecentActivity($authUser, $displayTz),
        ];
    }

    /** Single-pass conditional aggregation for student KPIs & status counts */
    private function getStudentAggregates(array $filters): array
    {
        $query = DB::table('students')
            ->join('student_academics', 'students.id', '=', 'student_academics.student_id')
            ->leftJoin('student_profiles', 'students.id', '=', 'student_profiles.student_id')
            ->whereNull('students.deleted_at');

        $this->applyAcademicFilters($query, $filters);

        $row = $query->selectRaw("
            COUNT(students.id) as total,
            SUM(CASE WHEN LOWER(students.status) = 'enrolled' THEN 1 ELSE 0 END) as enrolled,
            SUM(CASE WHEN LOWER(students.status) = 'pending' THEN 1 ELSE 0 END) as pending,
            SUM(CASE WHEN LOWER(students.status) = 'on hold' THEN 1 ELSE 0 END) as on_hold,
            SUM(CASE WHEN LOWER(students.status) = 'graduate' THEN 1 ELSE 0 END) as graduate,
            SUM(CASE WHEN LOWER(students.status) = 'drop out' THEN 1 ELSE 0 END) as drop_out,
            SUM(CASE WHEN LOWER(students.status) = 'released' THEN 1 ELSE 0 END) as released,
            SUM(CASE WHEN LOWER(students.status) = 'enrolled' AND student_academics.grade_level = '11' THEN 1 ELSE 0 END) as g11_enrolled,
            SUM(CASE WHEN LOWER(students.status) = 'enrolled' AND student_academics.grade_level = '12' THEN 1 ELSE 0 END) as g12_enrolled,
            SUM(CASE WHEN LOWER(students.status) = 'enrolled' AND student_profiles.gender = 'Male' THEN 1 ELSE 0 END) as male_enrolled,
            SUM(CASE WHEN LOWER(students.status) = 'enrolled' AND student_profiles.gender = 'Female' THEN 1 ELSE 0 END) as female_enrolled,
            SUM(CASE WHEN LOWER(students.status) = 'enrolled' AND student_academics.learning_modality = 'Face-to-Face' THEN 1 ELSE 0 END) as f2f_enrolled,
            SUM(CASE WHEN LOWER(students.status) = 'enrolled' AND student_academics.learning_modality = 'Modular' THEN 1 ELSE 0 END) as modular_enrolled
        ")->first();

        return [
            'total' => (int) ($row->total ?? 0),
            'enrolled' => (int) ($row->enrolled ?? 0),
            'pending' => (int) ($row->pending ?? 0),
            'on_hold' => (int) ($row->on_hold ?? 0),
            'graduate' => (int) ($row->graduate ?? 0),
            'drop_out' => (int) ($row->drop_out ?? 0),
            'released' => (int) ($row->released ?? 0),
            'g11_enrolled' => (int) ($row->g11_enrolled ?? 0),
            'g12_enrolled' => (int) ($row->g12_enrolled ?? 0),
            'male_enrolled' => (int) ($row->male_enrolled ?? 0),
            'female_enrolled' => (int) ($row->female_enrolled ?? 0),
            'f2f_enrolled' => (int) ($row->f2f_enrolled ?? 0),
            'modular_enrolled' => (int) ($row->modular_enrolled ?? 0),
        ];
    }

    /** Enrolled students grouped by active strand + UNASSIGNED bucket */
    private function getEnrolledPerStrand(array $filters, int $totalEnrolled): array
    {
        $countsQuery = DB::table('students')
            ->join('student_academics', 'students.id', '=', 'student_academics.student_id')
            ->leftJoin('strands', function ($join) {
                $join->on('student_academics.strand_id', '=', 'strands.id')
                    ->whereNull('strands.deleted_at');
            })
            ->whereNull('students.deleted_at')
            ->whereRaw("LOWER(students.status) = 'enrolled'");

        $this->applyAcademicFilters($countsQuery, $filters);

        $rawCounts = $countsQuery
            ->selectRaw('strands.id as active_strand_id, COUNT(students.id) as student_count')
            ->groupBy('strands.id')
            ->get()
            ->keyBy(fn ($r) => $r->active_strand_id ?? '__unassigned__');

        $strandsQuery = Strand::query()->select(['id', 'code', 'description'])->orderBy('code');
        if (! empty($filters['strand_id'])) {
            $strandsQuery->where('id', $filters['strand_id']);
        }

        $result = [];
        foreach ($strandsQuery->get() as $strand) {
            $count = (int) ($rawCounts->get($strand->id)->student_count ?? 0);
            $result[] = [
                'strand_id' => $strand->id,
                'code' => $strand->code,
                'description' => $strand->description,
                'count' => $count,
                'pct' => $this->safePercent($count, $totalEnrolled),
            ];
        }

        $unassignedCount = (int) ($rawCounts->get('__unassigned__')->student_count ?? 0);
        if ($unassignedCount > 0 && empty($filters['strand_id'])) {
            $result[] = [
                'strand_id' => null,
                'code' => 'UNASSIGNED',
                'description' => 'No Active Strand Assigned',
                'count' => $unassignedCount,
                'pct' => $this->safePercent($unassignedCount, $totalEnrolled),
            ];
        }

        usort($result, fn ($a, $b) => $b['count'] <=> $a['count']);

        return $result;
    }

    /** Section capacity & utilization (2 lightweight queries, zero N+1) */
    private function getSectionUtilization(array $filters): array
    {
        $sectionsQuery = DB::table('sections')
            ->leftJoin('strands', function ($join) {
                $join->on('sections.strand_id', '=', 'strands.id')
                    ->whereNull('strands.deleted_at');
            })
            ->whereNull('sections.deleted_at')
            ->select([
                'sections.id',
                'sections.name',
                'sections.grade_level',
                'sections.capacity',
                'strands.code as strand_code',
            ])
            ->orderBy('sections.grade_level')
            ->orderBy('sections.name');

        if (($filters['grade_level'] ?? 'all') !== 'all') {
            $sectionsQuery->where('sections.grade_level', $filters['grade_level']);
        }
        if (! empty($filters['strand_id'])) {
            $sectionsQuery->where('sections.strand_id', $filters['strand_id']);
        }

        $sections = $sectionsQuery->get();

        $enrolledQuery = DB::table('students')
            ->join('student_academics', 'students.id', '=', 'student_academics.student_id')
            ->whereNull('students.deleted_at')
            ->whereRaw("LOWER(students.status) = 'enrolled'")
            ->whereNotNull('student_academics.section_id');

        $this->applyAcademicFilters($enrolledQuery, $filters);

        $enrolledMap = $enrolledQuery
            ->selectRaw('student_academics.section_id, COUNT(students.id) as enrolled_count')
            ->groupBy('student_academics.section_id')
            ->pluck('enrolled_count', 'section_id');

        $rows = [];
        $totalCapacity = 0;
        $totalEnrolled = 0;
        $fullCount = 0;
        $nearFullCount = 0;
        $openCount = 0;

        foreach ($sections as $section) {
            $capacity = max(0, (int) $section->capacity);
            $enrolled = (int) ($enrolledMap[$section->id] ?? 0);
            $remaining = max(0, $capacity - $enrolled);
            $utilization = $this->safePercent($enrolled, $capacity);

            if ($utilization >= 100.0) {
                $slotStatus = 'full';
                $fullCount++;
            } elseif ($utilization >= 85.0) {
                $slotStatus = 'near_full';
                $nearFullCount++;
            } else {
                $slotStatus = 'open';
                $openCount++;
            }

            $totalCapacity += $capacity;
            $totalEnrolled += $enrolled;

            $rows[] = [
                'section_id' => $section->id,
                'name' => $section->name,
                'strand_code' => $section->strand_code ?? 'N/A',
                'grade_level' => (string) $section->grade_level,
                'enrolled' => $enrolled,
                'capacity' => $capacity,
                'remaining' => $remaining,
                'utilization_pct' => $utilization,
                'slot_status' => $slotStatus,
            ];
        }

        usort($rows, fn ($a, $b) => [$b['utilization_pct'], $b['enrolled']] <=> [$a['utilization_pct'], $a['enrolled']]);

        return [
            'summary' => [
                'total_sections' => count($rows),
                'total_capacity' => $totalCapacity,
                'total_enrolled' => $totalEnrolled,
                'remaining_slots' => max(0, $totalCapacity - $totalEnrolled),
                'utilization_pct' => $this->safePercent($totalEnrolled, $totalCapacity),
                'full_count' => $fullCount,
                'near_full_count' => $nearFullCount,
                'open_count' => $openCount,
            ],
            'sections' => $rows,
        ];
    }

    /** Document request backlog + date-range fulfillment metrics */
    private function getDocumentRequestMetrics(Carbon $startDb, Carbon $endDb): array
    {
        $pendingBacklog = (int) DB::table('requests')
            ->whereNull('deleted_at')
            ->whereRaw("LOWER(status) = 'pending'")
            ->count();

        $rangeRow = DB::table('requests')
            ->whereNull('deleted_at')
            ->whereBetween('created_at', [$startDb, $endDb])
            ->selectRaw("
                COUNT(id) as submitted_in_range,
                SUM(CASE WHEN LOWER(status) = 'released' THEN 1 ELSE 0 END) as released_in_range
            ")
            ->first();

        $submitted = (int) ($rangeRow->submitted_in_range ?? 0);
        $released = (int) ($rangeRow->released_in_range ?? 0);

        return [
            'pending_backlog' => $pendingBacklog,
            'submitted_in_range' => $submitted,
            'released_in_range' => $released,
            'fulfillment_rate_pct' => $this->safePercent($released, $submitted),
        ];
    }

    /** Lean cursor-based requirement audit matching AcademicReportService rules */
    private function getRequirementsCompliance(array $filters): array
    {
        $query = DB::table('students')
            ->join('student_academics', 'students.id', '=', 'student_academics.student_id')
            ->leftJoin('student_requirements', 'students.id', '=', 'student_requirements.student_id')
            ->whereNull('students.deleted_at')
            ->select([
                'student_academics.grade_level',
                'student_requirements.hard_copies',
                'student_requirements.psa',
                'student_requirements.form_137',
                'student_requirements.good_moral',
                'student_requirements.diploma',
                'student_requirements.form_138',
                'student_requirements.photo_2x2',
            ]);

        $this->applyAcademicFilters($query, $filters);

        $audited = 0;
        $complete = 0;
        $deficient = 0;
        $missingDocTally = array_fill_keys(array_keys(self::HARD_COPY_DOCS), 0);

        foreach ($query->cursor() as $row) {
            $audited++;
            $studentGrade = (string) ($row->grade_level ?? '');
            $hardCopies = is_string($row->hard_copies)
                ? (json_decode($row->hard_copies, true) ?: [])
                : (is_array($row->hard_copies) ? $row->hard_copies : []);

            $hasMissing = false;

            foreach (self::HARD_COPY_DOCS as $canonicalKey => $meta) {
                if ($meta['grade_only'] !== null && $studentGrade !== $meta['grade_only']) {
                    continue;
                }

                $isDigitalMissing = array_key_exists($canonicalKey, self::DIGITAL_DOCS)
                    && empty($row->$canonicalKey);
                $isHardMissing = ! $this->isHardCopySubmitted($hardCopies, $meta['key'], $canonicalKey);

                if ($isDigitalMissing || $isHardMissing) {
                    $hasMissing = true;
                    $missingDocTally[$canonicalKey]++;
                }
            }

            if ($hasMissing) {
                $deficient++;
            } else {
                $complete++;
            }
        }

        arsort($missingDocTally);
        $topKey = array_key_first($missingDocTally);
        $topCount = $topKey ? $missingDocTally[$topKey] : 0;

        return [
            'audited_count' => $audited,
            'complete_count' => $complete,
            'deficient_count' => $deficient,
            'deficiency_rate_pct' => $this->safePercent($deficient, $audited),
            'top_missing_doc' => $topCount > 0 ? [
                'key' => $topKey,
                'label' => self::HARD_COPY_DOCS[$topKey]['label'],
                'count' => $topCount,
            ] : null,
        ];
    }

    /** Oldest-first pending students queue */
    private function getPendingStudentsQueue(array $filters, string $displayTz): array
    {
        $query = DB::table('students')
            ->join('student_academics', 'students.id', '=', 'student_academics.student_id')
            ->leftJoin('strands', function ($join) {
                $join->on('student_academics.strand_id', '=', 'strands.id')
                    ->whereNull('strands.deleted_at');
            })
            ->whereNull('students.deleted_at')
            ->whereRaw("LOWER(students.status) = 'pending'")
            ->select([
                'students.id',
                'students.lrn',
                'students.first_name',
                'students.middle_name',
                'students.last_name',
                'students.suffix',
                'students.created_at',
                'student_academics.grade_level',
                'strands.code as strand_code',
            ])
            ->orderBy('students.created_at', 'asc')
            ->limit(5);

        $this->applyAcademicFilters($query, $filters);

        $nowManila = now($displayTz);

        return $query->get()->map(function ($s) use ($displayTz, $nowManila) {
            $created = $s->created_at ? Carbon::parse($s->created_at)->setTimezone($displayTz) : null;

            return [
                'id' => $s->id,
                'lrn' => $s->lrn,
                'full_name' => $this->formatStudentFullName($s),
                'strand_code' => $s->strand_code ?? 'UNASSIGNED',
                'grade_level' => (string) $s->grade_level,
                'created_at' => $created?->toIso8601String(),
                'days_pending' => $created ? (int) $created->diffInDays($nowManila) : 0,
            ];
        })->values()->toArray();
    }

    /** Oldest-first pending document requests queue */
    private function getPendingRequestsQueue(string $displayTz): array
    {
        $rows = DB::table('requests')
            ->leftJoin('students', 'requests.student_id', '=', 'students.id')
            ->whereNull('requests.deleted_at')
            ->whereRaw("LOWER(requests.status) = 'pending'")
            ->select([
                'requests.id',
                'requests.type',
                'requests.purpose',
                'requests.created_at',
                'students.lrn',
                'students.first_name',
                'students.middle_name',
                'students.last_name',
                'students.suffix',
            ])
            ->orderBy('requests.created_at', 'asc')
            ->limit(5)
            ->get();

        $nowManila = now($displayTz);

        return $rows->map(function ($r) use ($displayTz, $nowManila) {
            $created = $r->created_at ? Carbon::parse($r->created_at)->setTimezone($displayTz) : null;
            $studentName = ! empty($r->last_name)
                ? $this->formatStudentFullName($r)
                : 'DELETED STUDENT';

            return [
                'id' => $r->id,
                'student_name' => $studentName,
                'lrn' => $r->lrn ?? 'N/A',
                'type' => $r->type,
                'purpose' => $r->purpose ?: 'N/A',
                'created_at' => $created?->toIso8601String(),
                'days_waiting' => $created ? (int) $created->diffInDays($nowManila) : 0,
            ];
        })->values()->toArray();
    }

    /** Role-scoped recent activity feed matching ActivityLogController RBAC */
    private function getRecentActivity(User $authUser, string $displayTz): array
    {
        $query = ActivityLog::with([
            'user:id,first_name,middle_name,last_name,suffix,role,deleted_at',
        ])->latest()->limit(6);

        if ($authUser->role !== 'admin') {
            $query->where('user_id', $authUser->id);
        }

        return $query->get()->map(function ($log) use ($displayTz) {
            return [
                'id' => $log->id,
                'user_full_name' => $log->user->full_name,
                'user_role' => $log->user->role ?? 'deleted',
                'action' => $log->action,
                'description' => $log->description,
                'created_at' => $log->created_at
                    ? $log->created_at->copy()->setTimezone($displayTz)->toIso8601String()
                    : null,
            ];
        })->values()->toArray();
    }

    /** Academic Filter */
    private function applyAcademicFilters(Builder $query, array $filters): void
    {
        if (! empty($filters['school_year'])) {
            $query->where('student_academics.school_year', $filters['school_year']);
        }
        if (($filters['term'] ?? 'all') !== 'all') {
            $query->where('student_academics.term', $filters['term']);
        }
        if (($filters['grade_level'] ?? 'all') !== 'all') {
            $query->where('student_academics.grade_level', $filters['grade_level']);
        }
        if (! empty($filters['strand_id'])) {
            $query->where('student_academics.strand_id', $filters['strand_id']);
        }
    }

    /** Requirements Hard Copy */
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

    /** Student Full Name */
    private function formatStudentFullName(object $row): string
    {
        $middleInitial = ! empty($row->middle_name)
            ? ' '.strtoupper(substr(trim((string) $row->middle_name), 0, 1)).'.'
            : '';
        $suffix = ! empty($row->suffix) ? ' '.trim((string) $row->suffix) : '';

        return strtoupper(trim("{$row->last_name}, {$row->first_name}{$middleInitial}{$suffix}"));
    }

    /** Percent */
    private function safePercent(int|float $part, int|float $whole, int $precision = 1): float
    {
        if ($whole <= 0) {
            return 0.0;
        }

        return round(($part / $whole) * 100, $precision);
    }
}
