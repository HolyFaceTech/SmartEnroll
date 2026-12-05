<?php

namespace App\Services\Dashboard;

use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class ManagementDashboardMetrics
{
    /** Overview Management */
    public function build(string $actorRole, array $filters, Carbon $startDb, Carbon $endDb, Carbon $startDisplay, Carbon $endDisplay, string $displayTz): array
    {
        return [
            'intake_trend' => $this->getIntakeTrend($filters, $startDb, $endDb, $startDisplay, $endDisplay, $displayTz),
            'academic_profile' => $this->getAcademicProfile($filters),
            'user_audit' => $this->getUserAudit($actorRole),
            'staff_productivity' => $this->getStaffProductivity($actorRole, $startDb, $endDb, $displayTz),
        ];
    }

    /** Daily (<=31 days) or Weekly (>31 days) enrollment intake trend with zero-filled buckets */
    private function getIntakeTrend(array $filters, Carbon $startDb, Carbon $endDb, Carbon $startDisplay, Carbon $endDisplay, string $displayTz): array
    {
        $spanDays = $startDisplay->diffInDays($endDisplay) + 1;
        $grouping = $spanDays <= 31 ? 'daily' : 'weekly';

        $query = DB::table('students')
            ->join('student_academics', 'students.id', '=', 'student_academics.student_id')
            ->whereNull('students.deleted_at')
            ->whereBetween('students.created_at', [$startDb, $endDb])
            ->select(['students.created_at', 'students.status']);

        $this->applyAcademicFilters($query, $filters);

        $buckets = [];

        if ($grouping === 'daily') {
            $period = CarbonPeriod::create($startDisplay->copy()->startOfDay(), '1 day', $endDisplay->copy()->startOfDay());
            foreach ($period as $day) {
                $key = $day->format('Y-m-d');
                $buckets[$key] = [
                    'label' => $day->format('M d'),
                    'new_applications' => 0,
                    'officially_enrolled' => 0,
                ];
            }
        } else {
            $cursor = $startDisplay->copy()->startOfWeek();
            $lastWeekStart = $endDisplay->copy()->startOfWeek();
            while ($cursor->lte($lastWeekStart)) {
                $key = $cursor->format('Y-m-d');
                $buckets[$key] = [
                    'label' => $cursor->format('M d').' - '.$cursor->copy()->endOfWeek()->format('M d'),
                    'new_applications' => 0,
                    'officially_enrolled' => 0,
                ];
                $cursor->addWeek();
            }
        }

        foreach ($query->cursor() as $row) {
            if (empty($row->created_at)) {
                continue;
            }
            $dt = Carbon::parse($row->created_at)->setTimezone($displayTz);
            $bucketKey = $grouping === 'daily'
                ? $dt->format('Y-m-d')
                : $dt->copy()->startOfWeek()->format('Y-m-d');

            if (! isset($buckets[$bucketKey])) {
                continue;
            }

            $buckets[$bucketKey]['new_applications']++;
            if (strtolower((string) $row->status) === 'enrolled') {
                $buckets[$bucketKey]['officially_enrolled']++;
            }
        }

        return [
            'grouping' => $grouping,
            'labels' => array_column($buckets, 'label'),
            'new_applications' => array_column($buckets, 'new_applications'),
            'officially_enrolled' => array_column($buckets, 'officially_enrolled'),
        ];
    }

    /** Overall Avg GWA, Avg GWA per Strand, & Top 5 Feeder JHS Schools */
    private function getAcademicProfile(array $filters): array
    {
        $gwaQuery = DB::table('students')
            ->join('student_academics', 'students.id', '=', 'student_academics.student_id')
            ->leftJoin('strands', function ($join) {
                $join->on('student_academics.strand_id', '=', 'strands.id')
                    ->whereNull('strands.deleted_at');
            })
            ->whereNull('students.deleted_at')
            ->whereNotNull('student_academics.general_average');

        $this->applyAcademicFilters($gwaQuery, $filters);

        $strandRows = $gwaQuery
            ->selectRaw('strands.code as strand_code, COUNT(student_academics.general_average) as graded_count, AVG(student_academics.general_average) as avg_gwa, SUM(student_academics.general_average) as sum_gwa')
            ->groupBy('strands.code')
            ->get();

        $totalGraded = 0;
        $totalSum = 0.0;
        $avgPerStrand = [];

        foreach ($strandRows as $r) {
            $count = (int) $r->graded_count;
            $totalGraded += $count;
            $totalSum += (float) $r->sum_gwa;

            $avgPerStrand[] = [
                'code' => $r->strand_code ?? 'UNASSIGNED',
                'avg_gwa' => round((float) $r->avg_gwa, 2),
                'graded_count' => $count,
            ];
        }

        usort($avgPerStrand, fn ($a, $b) => $b['avg_gwa'] <=> $a['avg_gwa']);

        $feederQuery = DB::table('students')
            ->join('student_academics', 'students.id', '=', 'student_academics.student_id')
            ->whereNull('students.deleted_at')
            ->select('student_academics.current_school_attended');

        $this->applyAcademicFilters($feederQuery, $filters);

        $schoolCounts = [];
        $totalStudents = 0;
        foreach ($feederQuery->cursor() as $row) {
            $totalStudents++;
            $school = strtoupper(trim((string) ($row->current_school_attended ?? '')));
            if ($school === '') {
                continue;
            }
            $schoolCounts[$school] = ($schoolCounts[$school] ?? 0) + 1;
        }

        arsort($schoolCounts);
        $topFeeders = [];
        foreach (array_slice($schoolCounts, 0, 5, true) as $schoolName => $count) {
            $topFeeders[] = [
                'school_name' => $schoolName,
                'count' => $count,
                'share_pct' => $totalStudents > 0 ? round(($count / $totalStudents) * 100, 1) : 0.0,
            ];
        }

        return [
            'overall_avg_gwa' => $totalGraded > 0 ? round($totalSum / $totalGraded, 2) : null,
            'graded_students_count' => $totalGraded,
            'avg_gwa_per_strand' => $avgPerStrand,
            'top_feeder_schools' => $topFeeders,
        ];
    }

    /** User Account Health — Strictly strips Admin accounts when actorRole is Head */
    private function getUserAudit(string $actorRole): array
    {
        $query = DB::table('users')->whereNull('deleted_at');

        if ($actorRole !== 'admin') {
            $query->whereIn('role', ['head', 'staff']);
        }

        $row = $query->selectRaw("
            COUNT(id) as total,
            SUM(CASE WHEN LOWER(status) = 'active' THEN 1 ELSE 0 END) as active_count,
            SUM(CASE WHEN LOWER(status) != 'active' THEN 1 ELSE 0 END) as inactive_count,
            SUM(CASE WHEN email_verified_at IS NULL THEN 1 ELSE 0 END) as unverified_count,
            SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) as admin_count,
            SUM(CASE WHEN role = 'head' THEN 1 ELSE 0 END) as head_count,
            SUM(CASE WHEN role = 'staff' THEN 1 ELSE 0 END) as staff_count
        ")->first();

        $byRole = [
            'head' => (int) ($row->head_count ?? 0),
            'staff' => (int) ($row->staff_count ?? 0),
        ];

        if ($actorRole === 'admin') {
            $byRole = ['admin' => (int) ($row->admin_count ?? 0)] + $byRole;
        }

        return [
            'scope' => $actorRole === 'admin' ? 'all' : 'head_and_staff',
            'total' => (int) ($row->total ?? 0),
            'active' => (int) ($row->active_count ?? 0),
            'inactive' => (int) ($row->inactive_count ?? 0),
            'unverified' => (int) ($row->unverified_count ?? 0),
            'by_role' => $byRole,
        ];
    }

    /** Staff Productivity Matrix — Strictly excludes Admin logs for Head */
    private function getStaffProductivity(string $actorRole, Carbon $startDb, Carbon $endDb, string $displayTz): array
    {
        $query = DB::table('activity_logs')
            ->join('users', 'activity_logs.user_id', '=', 'users.id')
            ->whereNull('activity_logs.deleted_at')
            ->whereBetween('activity_logs.created_at', [$startDb, $endDb]);

        if ($actorRole !== 'admin') {
            $query->whereIn('users.role', ['head', 'staff']);
        }

        $rows = $query->selectRaw("
            users.id as user_id,
            users.first_name,
            users.middle_name,
            users.last_name,
            users.suffix,
            users.role,
            SUM(CASE WHEN LOWER(activity_logs.action) = 'create' THEN 1 ELSE 0 END) as creates_count,
            SUM(CASE WHEN LOWER(activity_logs.action) IN ('update', 'maintenance', 'recycle_bin_restore') THEN 1 ELSE 0 END) as updates_count,
            SUM(CASE WHEN LOWER(activity_logs.action) IN ('export_pdf', 'export_csv', 'export_zip', 'report_generation') THEN 1 ELSE 0 END) as exports_count,
            SUM(CASE WHEN activity_logs.action IN ('delete', 'bulk_delete', 'recycle_bin_force_delete') THEN 1 ELSE 0 END) as deletes,
            COUNT(activity_logs.id) as total_actions,
            MAX(activity_logs.created_at) as last_activity_at
        ")
            ->groupBy('users.id', 'users.first_name', 'users.middle_name', 'users.last_name', 'users.suffix', 'users.role')
            ->orderByDesc('total_actions')
            ->limit(5)
            ->get();

        return $rows->map(function ($r) use ($displayTz) {
            $middle = ! empty($r->middle_name) ? ' '.$r->middle_name.' ' : ' ';
            $suffix = ! empty($r->suffix) ? ' '.$r->suffix : '';
            $fullName = trim("{$r->first_name}{$middle}{$r->last_name}{$suffix}");

            return [
                'user_id' => $r->user_id,
                'full_name' => $fullName,
                'role' => $r->role,
                'creates' => (int) $r->creates_count,
                'updates' => (int) $r->updates_count,
                'exports' => (int) $r->exports_count,
                'deletes' => (int) ($row->deletes ?? 0),
                'total_actions' => (int) $r->total_actions,
                'last_activity_at' => $r->last_activity_at
                    ? Carbon::parse($r->last_activity_at)->setTimezone($displayTz)->toIso8601String()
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
}
