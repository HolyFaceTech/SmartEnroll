<?php

namespace App\Services\Sidebar;

use App\Events\SidebarIndicatorsUpdated;
use App\Models\ActivityLog;
use App\Models\Backup;
use App\Models\Request as DocumentRequest;
use App\Models\Section;
use App\Models\Status;
use App\Models\Strand;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Throwable;

class SidebarIndicatorService
{
    public const BACKUP_KEEP_LATEST = 5;

    public const RETENTION_DAYS = 30;

    public function forRole(string $role): array
    {
        return match (strtolower($role)) {
            'admin' => $this->getAdminIndicators(),
            'head', 'staff' => $this->getRegistrarIndicators(),
            default => [],
        };
    }

    public function getRegistrarIndicators(): array
    {
        $pendingStudentsCount = Student::query()
            ->whereRaw('LOWER(status) = ?', ['pending'])
            ->count();

        $requestsCount = DocumentRequest::query()
            ->whereRaw('LOWER(status) IN (?, ?)', ['pending', 'processing'])
            ->count();

        return [
            'students' => $pendingStudentsCount,
            'requests' => $requestsCount,
        ];
    }

    public function getAdminIndicators(): array
    {
        $cutoff = now()->subDays(self::RETENTION_DAYS);

        $systemStatusCount = Status::query()
            ->whereRaw('LOWER(status) = ?', ['processing'])
            ->count();

        $totalBackups = Backup::query()->count();
        $prunableBackups = max(0, $totalBackups - self::BACKUP_KEEP_LATEST);

        $prunableActivityLogs = ActivityLog::query()
            ->where('created_at', '<=', $cutoff)
            ->count();

        $prunableRecycleBin = 0;
        $trashedModels = [
            User::class,
            Student::class,
            Strand::class,
            Section::class,
            Subject::class,
            Status::class,
            DocumentRequest::class,
            ActivityLog::class,
        ];

        foreach ($trashedModels as $modelClass) {
            $prunableRecycleBin += $modelClass::onlyTrashed()
                ->where('deleted_at', '<=', $cutoff)
                ->count();
        }

        return [
            'system_status' => $systemStatusCount,
            'backup' => $prunableBackups,
            'recycle_bin' => $prunableRecycleBin,
            'activity_logs' => $prunableActivityLogs,
        ];
    }

    public function broadcastRegistrar(): void
    {
        $this->safeBroadcast('sidebar.registrar', $this->getRegistrarIndicators());
    }

    public function broadcastAdmin(): void
    {
        $this->safeBroadcast('sidebar.admin', $this->getAdminIndicators());
    }

    public function broadcastAll(): void
    {
        $this->broadcastRegistrar();
        $this->broadcastAdmin();
    }

    private function safeBroadcast(string $channel, array $indicators): void
    {
        try {
            broadcast(new SidebarIndicatorsUpdated($channel, $indicators));
        } catch (Throwable $e) {
            Log::warning("Sidebar WebSocket broadcast failed on [{$channel}]: ".$e->getMessage());
        }
    }
}
