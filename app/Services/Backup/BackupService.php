<?php

namespace App\Services\Backup;

use App\Models\Backup;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;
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

            return Backup::create([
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
        } finally {
            if ($tempSqlPath && File::exists($tempSqlPath)) {
                File::delete($tempSqlPath);
            }

            if ($tempZipPath && File::exists($tempZipPath)) {
                File::delete($tempZipPath);
            }

            $lock->release();
        }
    }

    /**
     * Delete a single backup archive from disk and database.
     */
    public function delete(Backup $backup): void
    {
        if (Storage::disk($backup->disk)->exists($backup->path)) {
            Storage::disk($backup->disk)->delete($backup->path);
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
     * Keep only the latest N backups and remove older archives.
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

        return $deletedCount;
    }
}
