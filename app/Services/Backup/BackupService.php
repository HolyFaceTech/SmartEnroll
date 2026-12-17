<?php

namespace App\Services\Backup;

use App\Models\Backup;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use ZipArchive;

class BackupService
{
    public const DISK = 'local';

    public const BACKUP_DIR = 'backups';

    private const TEMP_DIR = 'backups/tmp';

    private const LOCK_KEY = 'smartenroll_backup_lock';

    private const LOCK_SECONDS = 300;

    public function __construct(
        private readonly DatabaseDumper $databaseDumper,
        private readonly FileArchiver $fileArchiver,
    ) {}

    /**
     * Create an on-demand backup archive (full, database, or files).
     */
    public function create(string $type, ?string $notes, string $userId, string $triggeredByName): Backup
    {
        if (! class_exists(ZipArchive::class)) {
            throw new RuntimeException('PHP ZipArchive extension is not enabled on this server.');
        }

        $lock = Cache::lock(self::LOCK_KEY, self::LOCK_SECONDS);

        if (! $lock->get()) {
            abort(409, 'Another backup is currently running. Please wait for it to finish.');
        }

        $tempSqlPath = null;
        $tempZipPath = null;
        $movedZipPath = null;

        try {
            if (function_exists('set_time_limit')) {
                @set_time_limit(self::LOCK_SECONDS);
            }

            $backupRoot = Storage::disk(self::DISK)->path(self::BACKUP_DIR);
            $tempRoot = Storage::disk(self::DISK)->path(self::TEMP_DIR);

            File::ensureDirectoryExists($backupRoot, 0755, true);
            File::ensureDirectoryExists($tempRoot, 0755, true);

            $timestamp = now()->format('Y-m-d_His');
            $suffix = strtolower(Str::random(4));
            $filename = "smartenroll_{$type}_{$timestamp}_{$suffix}.zip";
            $relativePath = self::BACKUP_DIR.'/'.$filename;
            $finalZipPath = Storage::disk(self::DISK)->path($relativePath);

            $tempZipPath = $tempRoot.DIRECTORY_SEPARATOR.'tmp_'.$filename;

            $zip = new ZipArchive;
            if ($zip->open($tempZipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
                throw new RuntimeException('Unable to initialize backup ZIP archive.');
            }

            $databaseMeta = null;
            $filesMeta = null;

            if (in_array($type, ['full', 'database'], true)) {
                $tempSqlPath = $tempRoot.DIRECTORY_SEPARATOR."dump_{$timestamp}_{$suffix}.sql";
                $databaseMeta = $this->databaseDumper->dumpToFile($tempSqlPath);
                $zip->addFile($tempSqlPath, 'database/database.sql');
            }

            if (in_array($type, ['full', 'files'], true)) {
                $filesMeta = $this->fileArchiver->addPublicFilesToZip($zip);
            }

            $manifest = [
                'app' => config('app.name', 'SmartEnroll'),
                'type' => $type,
                'created_at' => now()->toIso8601String(),
                'triggered_by' => $triggeredByName,
                'notes' => $notes,
                'php_version' => PHP_VERSION,
                'laravel_version' => app()->version(),
                'database' => $databaseMeta ? [
                    'database_name' => $databaseMeta['database_name'],
                    'table_count' => $databaseMeta['table_count'],
                    'total_rows' => $databaseMeta['total_rows'],
                    'sql_sha256' => $databaseMeta['sql_sha256'],
                    'tables' => $databaseMeta['tables'],
                ] : null,
                'files' => $filesMeta,
            ];

            $zip->addFromString(
                'manifest.json',
                json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)
            );

            if (! $zip->close()) {
                throw new RuntimeException('Failed to finalize the backup ZIP archive.');
            }

            $sizeBytes = filesize($tempZipPath);
            $checksum = hash_file('sha256', $tempZipPath);

            if ($sizeBytes === false || $checksum === false) {
                throw new RuntimeException('Unable to read generated backup archive metadata.');
            }

            File::move($tempZipPath, $finalZipPath);
            $tempZipPath = null;
            $movedZipPath = $finalZipPath;

            $backup = Backup::create([
                'filename' => $filename,
                'type' => $type,
                'disk' => self::DISK,
                'path' => $relativePath,
                'size_bytes' => $sizeBytes,
                'checksum_sha256' => $checksum,
                'notes' => $notes,
                'manifest' => $manifest,
                'user_id' => $userId,
            ]);

            $movedZipPath = null;

            return $backup;
        } finally {
            if ($tempSqlPath && File::exists($tempSqlPath)) {
                File::delete($tempSqlPath);
            }

            if ($tempZipPath && File::exists($tempZipPath)) {
                File::delete($tempZipPath);
            }

            if ($movedZipPath && File::exists($movedZipPath)) {
                File::delete($movedZipPath);
            }

            $lock->release();
        }
    }

    /**
     * Delete a single backup archive from disk and database.
     */
    public function delete(Backup $backup): void
    {
        $disk = Storage::disk($backup->disk);

        if ($disk->exists($backup->path)) {
            $deleted = $disk->delete($backup->path);

            if (! $deleted || $disk->exists($backup->path)) {
                $fullPath = $disk->path($backup->path);
                clearstatcache(true, $fullPath);

                if (File::exists($fullPath)) {
                    @chmod($fullPath, 0666);
                    File::delete($fullPath);
                    clearstatcache(true, $fullPath);
                }

                if ($disk->exists($backup->path)) {
                    Log::error("BackupService failed to delete archive file from storage: {$fullPath}");

                    throw new RuntimeException(
                        "Unable to delete backup file ({$backup->filename}) from server storage. Check file permissions or locks."
                    );
                }
            }
        }

        $backup->delete();
    }

    /**
     * Delete multiple backup archives by IDs.
     */
    public function bulkDelete(array $ids): int
    {
        $backups = Backup::whereIn('id', $ids)->get();
        $deletedCount = 0;

        foreach ($backups as $backup) {
            $this->delete($backup);
            $deletedCount++;
        }

        return $deletedCount;
    }

    /**
     * Keep only the latest N backups and remove older archives plus orphaned disk files.
     */
    public function prune(int $keepLatest = 5): int
    {
        $keepIds = Backup::query()
            ->latest('created_at')
            ->latest('id')
            ->limit($keepLatest)
            ->pluck('id');

        $oldBackups = Backup::whereNotIn('id', $keepIds)->get();
        $deletedCount = 0;

        foreach ($oldBackups as $backup) {
            $this->delete($backup);
            $deletedCount++;
        }

        $lock = Cache::lock(self::LOCK_KEY, 30);
        if ($lock->get()) {
            try {
                $this->cleanupOrphanedFiles();
            } finally {
                $lock->release();
            }
        }

        return $deletedCount;
    }

    /**
     * Remove orphaned .zip files without DB records and stale temp files.
     */
    public function cleanupOrphanedFiles(): int
    {
        $disk = Storage::disk(self::DISK);
        $removed = 0;

        if ($disk->directoryExists(self::BACKUP_DIR)) {
            $trackedPaths = Backup::where('disk', self::DISK)
                ->pluck('path')
                ->map(fn ($p) => ltrim(str_replace('\\', '/', (string) $p), '/'))
                ->flip();

            foreach ($disk->files(self::BACKUP_DIR) as $filePath) {
                $normalized = ltrim(str_replace('\\', '/', $filePath), '/');

                if (! str_ends_with(strtolower($normalized), '.zip')) {
                    continue;
                }

                if ($trackedPaths->has($normalized)) {
                    continue;
                }

                if ($this->removeDiskFile($disk, $filePath)) {
                    $removed++;
                }
            }
        }

        if ($disk->directoryExists(self::TEMP_DIR)) {
            $staleCutoff = now()->subHour()->getTimestamp();

            foreach ($disk->files(self::TEMP_DIR) as $tempFile) {
                if (basename($tempFile) === '.gitignore') {
                    continue;
                }

                if ($disk->lastModified($tempFile) < $staleCutoff) {
                    if ($this->removeDiskFile($disk, $tempFile)) {
                        $removed++;
                    }
                }
            }
        }

        return $removed;
    }

    private function removeDiskFile($disk, string $relativePath): bool
    {
        $deleted = $disk->delete($relativePath);

        if (! $deleted || $disk->exists($relativePath)) {
            $fullPath = $disk->path($relativePath);
            clearstatcache(true, $fullPath);

            if (File::exists($fullPath)) {
                @chmod($fullPath, 0666);
                File::delete($fullPath);
                clearstatcache(true, $fullPath);
            }
        }

        if ($disk->exists($relativePath)) {
            Log::warning("BackupService could not remove orphaned file: {$relativePath}");

            return false;
        }

        return true;
    }
}
