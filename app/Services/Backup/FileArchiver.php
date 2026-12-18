<?php

namespace App\Services\Backup;

use App\Models\StudentRequirement;
use Illuminate\Support\Facades\Storage;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use SplFileInfo;
use ZipArchive;

class FileArchiver
{
    private const IGNORED_FILES = [
        '.gitignore',
        '.DS_Store',
        'Thumbs.db',
    ];

    /**
     * Add all stored private student files (requirements, photos) to an open ZipArchive.
     */
    public function addPublicFilesToZip(ZipArchive $zip): array
    {
        $studentsRoot = Storage::disk(StudentRequirement::STORAGE_DISK)->path('students');
        $fileCount = 0;
        $sourceBytes = 0;

        if (! is_dir($studentsRoot)) {
            return [
                'file_count' => 0,
                'source_bytes' => 0,
            ];
        }

        $rootNormalized = rtrim(str_replace('\\', '/', realpath($studentsRoot)), '/');

        $iterator = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($studentsRoot, RecursiveDirectoryIterator::SKIP_DOTS),
            RecursiveIteratorIterator::LEAVES_ONLY
        );

        /** @var SplFileInfo $file */
        foreach ($iterator as $file) {
            if (! $file->isFile() || ! $file->isReadable()) {
                continue;
            }

            $fileName = $file->getFilename();
            if (in_array($fileName, self::IGNORED_FILES, true)) {
                continue;
            }

            $realPath = $file->getRealPath();
            if ($realPath === false) {
                continue;
            }

            $normalizedPath = str_replace('\\', '/', $realPath);
            $relativePath = ltrim(substr($normalizedPath, strlen($rootNormalized)), '/');

            if (preg_match('#^temp_#', $relativePath)) {
                continue;
            }

            $zip->addFile($realPath, 'files/students/'.$relativePath);
            $fileCount++;
            $sourceBytes += (int) $file->getSize();
        }

        return [
            'file_count' => $fileCount,
            'source_bytes' => $sourceBytes,
        ];
    }
}
