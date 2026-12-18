<?php

namespace App\Services\Reports;

use App\Models\ActivityLog;
use App\Models\Maintenance;
use App\Models\Request as DocumentRequest;
use App\Models\Section;
use App\Models\Status;
use App\Models\Strand;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Carbon\Carbon;

class GovernanceReportService
{
    /** Main Dispatcher for Operational & Governance Reports */
    public function build(string $type, array $filters, string $actorRole): array
    {
        return match ($type) {
            'document-requests' => $this->buildDocumentRequests($filters),
            'user-accounts' => $this->buildUserAccounts($filters, $actorRole),
            'staff-activity' => $this->buildStaffActivity($filters, $actorRole),
            'system-health' => $this->buildSystemHealth($filters),
            default => ['has_data' => false, 'empty_message' => 'Unknown governance report type.'],
        };
    }

    /** Main Dispatcher for CSV Formatting */
    public function toCsvBlocks(string $type, array $payload): array
    {
        return match ($type) {
            'document-requests' => $this->documentRequestsCsv($payload),
            'user-accounts' => $this->userAccountsCsv($payload),
            'staff-activity' => $this->staffActivityCsv($payload),
            'system-health' => $this->systemHealthCsv($payload),
            default => [],
        };
    }

    /** Document Request & Issuance Report */
    private function buildDocumentRequests(array $filters): array
    {
        $startDate = Carbon::parse($filters['start_date'])->startOfDay();
        $endDate = Carbon::parse($filters['end_date'])->endOfDay();
        $status = $filters['status'] ?? 'all';
        $docType = $filters['document_type'] ?? null;
        $userId = $filters['user_id'] ?? null;

        $query = DocumentRequest::with([
            'student' => fn ($q) => $q->withTrashed()->with('academic.strand'),
            'user' => fn ($q) => $q->withTrashed(),
        ])
            ->whereBetween('created_at', [$startDate, $endDate])
            ->latest();

        if ($status !== 'all') {
            $query->where('status', $status);
        }
        if (! empty($docType) && strtolower($docType) !== 'all') {
            $query->where('type', $docType);
        }
        if (! empty($userId)) {
            $query->where('user_id', $userId);
        }

        $requests = $query->get();

        if ($requests->isEmpty()) {
            return [
                'has_data' => false,
                'empty_message' => 'No document request records found for the selected date range and filters.',
            ];
        }

        $total = $requests->count();
        $pendingCount = $requests->filter(fn ($r) => strtolower((string) $r->status) === 'pending')->count();
        $releasedCount = $requests->filter(fn ($r) => strtolower((string) $r->status) === 'released')->count();

        // Mini-Summary by Document Type
        $byType = $requests->groupBy(fn ($r) => strtoupper(trim((string) $r->type)))
            ->map(function ($subset, $typeLabel) {
                return [
                    'type' => $typeLabel,
                    'pending' => $subset->filter(fn ($r) => strtolower((string) $r->status) === 'pending')->count(),
                    'released' => $subset->filter(fn ($r) => strtolower((string) $r->status) === 'released')->count(),
                    'total' => $subset->count(),
                ];
            })
            ->sortByDesc('total')
            ->values()
            ->toArray();

        $topDoc = ! empty($byType) ? "{$byType[0]['type']} ({$byType[0]['total']})" : 'N/A';

        $rows = $requests->map(function ($r) {
            $student = $r->student;
            $studentName = $student ? trim("{$student->first_name} {$student->last_name}") : '';
            $processor = $r->user ? trim("{$r->user->first_name} {$r->user->last_name}") : 'Unassigned';

            return [
                'id' => $r->id,
                'request_date' => $r->created_at ? $r->created_at->format('Y-m-d h:i A') : 'N/A',
                'lrn' => $student?->lrn ?? 'N/A',
                'student_number' => $student?->student_number ?? 'N/A',
                'student_name' => strtoupper($studentName ?: 'Deleted Student'),
                'strand_code' => $student?->academic?->strand?->code ?? 'N/A',
                'type' => strtoupper((string) $r->type),
                'purpose' => $r->purpose ?: 'N/A',
                'status' => strtoupper((string) $r->status),
                'previous_status' => $r->previous_status ? strtoupper($r->previous_status) : 'N/A',
                'released_at' => $r->released_at ? $r->released_at->format('Y-m-d h:i A') : 'N/A',
                'claimed_at' => $r->claimed_at ? $r->claimed_at->format('Y-m-d h:i A') : 'N/A',
                'claimed_by' => $r->claimed_by ?: 'N/A',
                'processed_by' => $processor,
            ];
        })->toArray();

        return [
            'has_data' => true,
            'filter_summary' => "{$filters['start_date']} to {$filters['end_date']} | Status: ".strtoupper($status).' | Type: '.($docType ?: 'ALL'),
            'kpis' => [
                ['label' => 'Total Requests', 'value' => $total],
                ['label' => 'Pending', 'value' => $pendingCount],
                ['label' => 'Released', 'value' => $releasedCount],
                ['label' => 'Top Requested Doc', 'value' => $topDoc],
            ],
            'by_type' => $byType,
            'rows' => $rows,
            'totals' => [
                'pending' => $pendingCount,
                'released' => $releasedCount,
                'total' => $total,
            ],
        ];
    }

    /** Document Request */
    private function documentRequestsCsv(array $payload): array
    {
        $summaryRows = array_map(fn ($r) => [$r['type'], $r['pending'], $r['released'], $r['total']], $payload['by_type']);

        $detailHeaders = [
            'Request ID', 'Request Date', 'LRN', 'Student Number', 'Student Name', 'Strand',
            'Document Type', 'Purpose', 'Status', 'Previous Status',
            'Released At', 'Claimed At', 'Claimed By', 'Processed By',
        ];

        $detailRows = array_map(fn ($r) => [
            $r['id'], $r['request_date'], $r['lrn'], $r['student_number'], $r['student_name'], $r['strand_code'],
            $r['type'], $r['purpose'], $r['status'], $r['previous_status'],
            $r['released_at'], $r['claimed_at'], $r['claimed_by'], $r['processed_by'],
        ], $payload['rows']);

        return [
            [
                'section_title' => 'SUMMARY BY DOCUMENT TYPE',
                'headers' => ['Document Type', 'Pending', 'Released', 'Total'],
                'rows' => $summaryRows,
                'totals' => ['TOTAL', $payload['totals']['pending'], $payload['totals']['released'], $payload['totals']['total']],
            ],
            [
                'section_title' => 'ITEMIZED DOCUMENT REQUEST LOG',
                'headers' => $detailHeaders,
                'rows' => $detailRows,
                'totals' => ['TOTAL REQUESTS', count($detailRows)],
            ],
        ];
    }

    /** User Accounts & Access Audit Report */
    private function buildUserAccounts(array $filters, string $actorRole): array
    {
        $roleFilter = $filters['role'] ?? 'all';
        $statusFilter = $filters['status'] ?? 'all';
        $verification = $filters['verification'] ?? 'all';

        $query = User::query()->orderBy('role')->orderBy('last_name');

        // Strict Role Scope Enforcement: Head cannot see Admin accounts
        if ($actorRole !== 'admin') {
            $query->whereIn('role', ['head', 'staff']);
        }

        if ($roleFilter !== 'all') {
            $query->where('role', $roleFilter);
        }
        if ($statusFilter !== 'all') {
            $query->where('status', $statusFilter);
        }
        if ($verification === 'verified') {
            $query->whereNotNull('email_verified_at');
        } elseif ($verification === 'unverified') {
            $query->whereNull('email_verified_at');
        }

        $users = $query->get();

        if ($users->isEmpty()) {
            return [
                'has_data' => false,
                'empty_message' => 'No user accounts match the selected audit filters.',
            ];
        }

        $total = $users->count();
        $activeCount = $users->filter(fn ($u) => strtolower((string) $u->status) === 'active')->count();
        $inactiveCount = $total - $activeCount;
        $unverifiedCount = $users->filter(fn ($u) => empty($u->email_verified_at))->count();

        $rows = $users->map(fn ($u) => [
            'id' => $u->id,
            'full_name' => strtoupper($u->full_name),
            'email' => $u->email,
            'role' => strtoupper((string) $u->role),
            'status' => strtoupper((string) $u->status),
            'contact_number' => $u->contact_number ?? 'N/A',
            'gender' => $u->gender ?? 'N/A',
            'birthday' => $u->birthday ? $u->birthday->format('Y-m-d') : 'N/A',
            'age' => $u->age ?? 'N/A',
            'is_verified' => $u->email_verified_at ? 'Yes' : 'No',
            'email_verified_at' => $u->email_verified_at ? $u->email_verified_at->format('Y-m-d h:i A') : 'Unverified',
            'login_at' => $u->login_at ? $u->login_at->format('Y-m-d h:i A') : 'Never',
            'created_at' => $u->created_at ? $u->created_at->format('Y-m-d h:i A') : 'N/A',
        ])->toArray();

        $scopeNote = $actorRole === 'admin' ? 'All Roles' : 'Head & Staff Scope';

        return [
            'has_data' => true,
            'filter_summary' => "Scope: {$scopeNote} | Role: ".strtoupper($roleFilter).' | Status: '.strtoupper($statusFilter).' | Verification: '.strtoupper($verification),
            'kpis' => [
                ['label' => 'Total Accounts', 'value' => $total],
                ['label' => 'Active', 'value' => $activeCount],
                ['label' => 'Inactive', 'value' => $inactiveCount],
                ['label' => 'Unverified Emails', 'value' => $unverifiedCount],
            ],
            'rows' => $rows,
        ];
    }

    /** User Accounts */
    private function userAccountsCsv(array $payload): array
    {
        $headers = [
            'User ID', 'Full Name', 'Email', 'Role', 'Status', 'Contact Number',
            'Gender', 'Birthday', 'Age', 'Email Verified At', 'Last Login At', 'Created At',
        ];

        $rows = array_map(fn ($r) => [
            $r['id'], $r['full_name'], $r['email'], $r['role'], $r['status'], $r['contact_number'],
            $r['gender'], $r['birthday'], $r['age'], $r['email_verified_at'], $r['login_at'], $r['created_at'],
        ], $payload['rows']);

        return [[
            'section_title' => 'USER ACCOUNTS & ACCESS AUDIT',
            'headers' => $headers,
            'rows' => $rows,
            'totals' => ['TOTAL ACCOUNTS', count($rows)],
        ]];
    }

    /** Staff Activity & Productivity Summary Report */
    private function buildStaffActivity(array $filters, string $actorRole): array
    {
        $startDate = Carbon::parse($filters['start_date'])->startOfDay();
        $endDate = Carbon::parse($filters['end_date'])->endOfDay();
        $roleFilter = $filters['role'] ?? 'all';
        $actionFilter = $filters['action'] ?? null;

        $query = ActivityLog::with([
            'user:id,first_name,middle_name,last_name,suffix,email,role,deleted_at',
        ])->whereBetween('created_at', [$startDate, $endDate]);

        if ($actorRole !== 'admin') {
            $query->whereHas('user', fn ($q) => $q->withTrashed()->whereIn('role', ['head', 'staff']));
        }

        if ($roleFilter !== 'all') {
            $query->whereHas('user', fn ($q) => $q->withTrashed()->where('role', $roleFilter));
        }

        if (! empty($actionFilter) && strtolower($actionFilter) !== 'all') {
            $query->where('action', $actionFilter);
        }

        $logs = $query->get();

        if ($logs->isEmpty()) {
            return [
                'has_data' => false,
                'empty_message' => 'No activity logs found for the selected date range and filters.',
            ];
        }

        $actionFrequency = $logs->groupBy(fn ($l) => strtoupper((string) $l->action))
            ->map->count()
            ->sortDesc();

        $topAction = $actionFrequency->keys()->first() ?? 'N/A';
        $topActionCount = $actionFrequency->first() ?? 0;

        $matrix = $logs->groupBy(fn ($l) => $l->user_id ?? 'deleted_user')
            ->map(function ($userLogs) {
                $firstUser = $userLogs->first()->user;
                $counts = [
                    'logins' => 0,
                    'creates' => 0,
                    'updates' => 0,
                    'deletes' => 0,
                    'exports' => 0,
                    'imports' => 0,
                ];

                foreach ($userLogs as $log) {
                    $act = strtolower((string) $log->action);
                    if ($act === 'login') {
                        $counts['logins']++;
                    } elseif ($act === 'create') {
                        $counts['creates']++;
                    } elseif (in_array($act, ['update', 'maintenance', 'restore'], true)) {
                        $counts['updates']++;
                    } elseif (in_array($act, ['delete', 'bulk_delete', 'force_delete'], true)) {
                        $counts['deletes']++;
                    } elseif (in_array($act, ['export_pdf', 'export_csv', 'export_zip', 'download'], true)) {
                        $counts['exports']++;
                    } elseif ($act === 'import_csv') {
                        $counts['imports']++;
                    }
                }

                $lastLog = $userLogs->sortByDesc('created_at')->first();

                return array_merge([
                    'staff_name' => strtoupper($firstUser->full_name),
                    'email' => $firstUser->email ?? 'N/A',
                    'role' => strtoupper((string) ($firstUser->role ?? 'DELETED')),
                    'total_actions' => $userLogs->count(),
                    'last_activity' => $lastLog?->created_at ? $lastLog->created_at->format('Y-m-d h:i A') : 'N/A',
                ], $counts);
            })
            ->sortByDesc('total_actions')
            ->values();

        $totals = [
            'logins' => $matrix->sum('logins'),
            'creates' => $matrix->sum('creates'),
            'updates' => $matrix->sum('updates'),
            'deletes' => $matrix->sum('deletes'),
            'exports' => $matrix->sum('exports'),
            'imports' => $matrix->sum('imports'),
            'total_actions' => $matrix->sum('total_actions'),
        ];

        $scopeNote = $actorRole === 'admin' ? 'All Users' : 'Head & Staff Scope';

        return [
            'has_data' => true,
            'filter_summary' => "{$filters['start_date']} to {$filters['end_date']} | {$scopeNote} | Role: ".strtoupper($roleFilter).' | Action: '.strtoupper($actionFilter ?: 'ALL'),
            'kpis' => [
                ['label' => 'Total Logged Actions', 'value' => $logs->count()],
                ['label' => 'Active Staff Count', 'value' => $matrix->count()],
                ['label' => 'Top Action Type', 'value' => $topAction, 'sub' => "{$topActionCount} occurrences"],
            ],
            'rows' => $matrix->toArray(),
            'totals' => $totals,
        ];
    }

    /** Staff Activity */
    private function staffActivityCsv(array $payload): array
    {
        $headers = [
            'Staff Name', 'Email', 'Role', 'Logins', 'Creates', 'Updates',
            'Deletes', 'Exports (PDF/CSV/ZIP)', 'Imports', 'Total Actions', 'Last Activity',
        ];

        $rows = array_map(fn ($r) => [
            $r['staff_name'], $r['email'], $r['role'], $r['logins'], $r['creates'], $r['updates'],
            $r['deletes'], $r['exports'], $r['imports'], $r['total_actions'], $r['last_activity'],
        ], $payload['rows']);

        $t = $payload['totals'];

        return [[
            'section_title' => 'STAFF ACTIVITY & PRODUCTIVITY MATRIX',
            'headers' => $headers,
            'rows' => $rows,
            'totals' => [
                'GRAND TOTAL', '', '', $t['logins'], $t['creates'], $t['updates'],
                $t['deletes'], $t['exports'], $t['imports'], $t['total_actions'], '',
            ],
        ]];
    }

    /** System Status, Maintenance & Recycle Bin Report */
    private function buildSystemHealth(array $filters): array
    {
        $startDate = Carbon::parse($filters['start_date'])->startOfDay();
        $endDate = Carbon::parse($filters['end_date'])->endOfDay();
        $statusFilter = $filters['system_status'] ?? 'all';

        // System Statuses
        $statusQuery = Status::whereBetween('created_at', [$startDate, $endDate])->latest();
        if ($statusFilter !== 'all') {
            $statusQuery->where('status', $statusFilter);
        }
        $statuses = $statusQuery->get()->map(fn ($s) => [
            'name' => $s->name,
            'description' => $s->description ?? 'N/A',
            'status' => strtoupper((string) $s->status),
            'created_at' => $s->created_at ? $s->created_at->format('Y-m-d h:i A') : 'N/A',
            'done_at' => $s->done_at ? $s->done_at->format('Y-m-d h:i A') : 'Pending',
        ])->toArray();

        // Maintenance State / Logs (is_enabled + timestamps only)
        $maintenances = Maintenance::whereBetween('updated_at', [$startDate, $endDate])
            ->latest('updated_at')
            ->get()
            ->map(fn ($m) => [
                'state' => $m->is_enabled ? 'ENABLED' : 'DISABLED',
                'created_at' => $m->created_at ? $m->created_at->format('Y-m-d h:i A') : 'N/A',
                'updated_at' => $m->updated_at ? $m->updated_at->format('Y-m-d h:i A') : 'N/A',
            ])->toArray();

        // Real-Time Recycle Bin Snapshot (8 Soft-Deletable Modules)
        $recycleBin = [
            ['module' => 'Users', 'trashed_count' => User::onlyTrashed()->count()],
            ['module' => 'Students', 'trashed_count' => Student::onlyTrashed()->count()],
            ['module' => 'Strands', 'trashed_count' => Strand::onlyTrashed()->count()],
            ['module' => 'Sections', 'trashed_count' => Section::onlyTrashed()->count()],
            ['module' => 'Subjects', 'trashed_count' => Subject::onlyTrashed()->count()],
            ['module' => 'Document Requests', 'trashed_count' => DocumentRequest::onlyTrashed()->count()],
            ['module' => 'System Statuses', 'trashed_count' => Status::onlyTrashed()->count()],
            ['module' => 'Activity Logs', 'trashed_count' => ActivityLog::onlyTrashed()->count()],
        ];

        $totalTrashed = array_sum(array_column($recycleBin, 'trashed_count'));

        if (empty($statuses) && empty($maintenances) && $totalTrashed === 0) {
            return [
                'has_data' => false,
                'empty_message' => 'No system status, maintenance records, or trashed items found for the selected range.',
            ];
        }

        $processingCount = count(array_filter($statuses, fn ($s) => $s['status'] === 'PROCESSING'));

        return [
            'has_data' => true,
            'filter_summary' => "{$filters['start_date']} to {$filters['end_date']} | System Status Filter: ".strtoupper($statusFilter).' | Recycle Bin: Live Snapshot',
            'kpis' => [
                ['label' => 'Status Records', 'value' => count($statuses), 'sub' => "{$processingCount} processing"],
                ['label' => 'Maintenance Logs', 'value' => count($maintenances)],
                ['label' => 'Recycle Bin Items', 'value' => $totalTrashed, 'sub' => 'Across 8 modules'],
            ],
            'statuses' => $statuses,
            'maintenances' => $maintenances,
            'recycle_bin' => $recycleBin,
            'total_trashed' => $totalTrashed,
        ];
    }

    /** System Health */
    private function systemHealthCsv(array $payload): array
    {
        return [
            [
                'section_title' => 'PART 1: SYSTEM STATUSES',
                'headers' => ['Name', 'Description', 'Status', 'Created At', 'Done At'],
                'rows' => array_map(fn ($r) => [$r['name'], $r['description'], $r['status'], $r['created_at'], $r['done_at']], $payload['statuses']),
                'totals' => ['TOTAL STATUSES', count($payload['statuses'])],
            ],
            [
                'section_title' => 'PART 2: MAINTENANCE LOGS',
                'headers' => ['State', 'Created At', 'Updated At'],
                'rows' => array_map(fn ($r) => [$r['state'], $r['created_at'], $r['updated_at']], $payload['maintenances']),
                'totals' => ['TOTAL MAINTENANCE LOGS', count($payload['maintenances'])],
            ],
            [
                'section_title' => 'PART 3: RECYCLE BIN SNAPSHOT (REAL-TIME)',
                'headers' => ['Module', 'Trashed Count'],
                'rows' => array_map(fn ($r) => [$r['module'], $r['trashed_count']], $payload['recycle_bin']),
                'totals' => ['TOTAL TRASHED ITEMS', $payload['total_trashed']],
            ],
        ];
    }
}
