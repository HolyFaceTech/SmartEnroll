<?php

namespace App\Services\Dashboard;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\ActivityLog;
use App\Models\Request as DocumentRequest;
use App\Models\Section;
use App\Models\Status;
use App\Models\Strand;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class GovernanceDashboardMetrics
{
    /** Overview Management */
    public function build(string $displayTz): array
    {
        return [
            'maintenance' => $this->getMaintenanceAndStatusMetrics($displayTz),
            'infrastructure' => $this->getInfrastructureMetrics(),
            'recycle_bin' => $this->getRecycleBinSnapshot(),
        ];
    }

    /** Maintenance Metrics */
    private function getMaintenanceAndStatusMetrics(string $displayTz): array
    {
        $state = CheckMaintenanceMode::getState();
        $isEnabled = (bool) ($state['is_enabled'] ?? false);
        $startedAt = ! empty($state['started_at'])
            ? Carbon::parse($state['started_at'])->setTimezone($displayTz)->toIso8601String()
            : null;

        $counts = DB::table('statuses')
            ->whereNull('deleted_at')
            ->selectRaw("
                SUM(CASE WHEN LOWER(status) = 'processing' THEN 1 ELSE 0 END) as processing_count,
                SUM(CASE WHEN LOWER(status) = 'done' THEN 1 ELSE 0 END) as done_count
            ")
            ->first();

        $activeStatuses = Status::query()
            ->select(['id', 'name', 'description', 'status', 'created_at'])
            ->where('status', 'processing')
            ->orderBy('created_at', 'asc')
            ->limit(5)
            ->get()
            ->map(fn ($s) => [
                'id' => $s->id,
                'name' => $s->name,
                'description' => $s->description,
                'created_at' => $s->created_at
                    ? $s->created_at->copy()->setTimezone($displayTz)->toIso8601String()
                    : null,
            ])
            ->values()
            ->toArray();

        return [
            'is_enabled' => $isEnabled,
            'started_at' => $startedAt,
            'processing_statuses_count' => (int) ($counts->processing_count ?? 0),
            'done_statuses_count' => (int) ($counts->done_count ?? 0),
            'active_statuses' => $activeStatuses,
        ];
    }

    /** Infastructure Metrics */
    private function getInfrastructureMetrics(): array
    {
        $userMorph = (new User)->getMorphClass();
        $now = now();

        $sessionRows = DB::table('personal_access_tokens')
            ->join('users', 'personal_access_tokens.tokenable_id', '=', 'users.id')
            ->where('personal_access_tokens.tokenable_type', $userMorph)
            ->whereNull('users.deleted_at')
            ->where(function ($q) use ($now) {
                $q->whereNull('personal_access_tokens.expires_at')
                    ->orWhere('personal_access_tokens.expires_at', '>', $now);
            })
            ->selectRaw('users.role, COUNT(personal_access_tokens.id) as token_count')
            ->groupBy('users.role')
            ->pluck('token_count', 'role');

        $byRole = [
            'admin' => (int) ($sessionRows['admin'] ?? 0),
            'head' => (int) ($sessionRows['head'] ?? 0),
            'staff' => (int) ($sessionRows['staff'] ?? 0),
        ];

        $pendingJobs = Schema::hasTable('jobs') ? (int) DB::table('jobs')->count() : 0;
        $failedJobs = Schema::hasTable('failed_jobs') ? (int) DB::table('failed_jobs')->count() : 0;

        return [
            'active_sessions_total' => array_sum($byRole),
            'active_sessions_by_role' => $byRole,
            'pending_jobs_count' => $pendingJobs,
            'failed_jobs_count' => $failedJobs,
        ];
    }

    /** Recycle Bin Items */
    private function getRecycleBinSnapshot(): array
    {
        $modules = [
            ['key' => 'users', 'label' => 'Users', 'count' => User::onlyTrashed()->count()],
            ['key' => 'students', 'label' => 'Students', 'count' => Student::onlyTrashed()->count()],
            ['key' => 'strands', 'label' => 'Strands', 'count' => Strand::onlyTrashed()->count()],
            ['key' => 'sections', 'label' => 'Sections', 'count' => Section::onlyTrashed()->count()],
            ['key' => 'subjects', 'label' => 'Subjects', 'count' => Subject::onlyTrashed()->count()],
            ['key' => 'requests', 'label' => 'Document Requests', 'count' => DocumentRequest::onlyTrashed()->count()],
            ['key' => 'statuses', 'label' => 'System Statuses', 'count' => Status::onlyTrashed()->count()],
            ['key' => 'activity_logs', 'label' => 'Activity Logs', 'count' => ActivityLog::onlyTrashed()->count()],
        ];

        return [
            'total_trashed' => array_sum(array_column($modules, 'count')),
            'modules' => $modules,
        ];
    }
}
