<?php

namespace App\Services\Backup;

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
     * Add all stored public files (student documents, uploads) to an open ZipArchive.
     */
    public function addPublicFilesToZip(ZipArchive $zip): array
    {
        $publicRoot = storage_path('app/public');
        $fileCount = 0;
        $sourceBytes = 0;

        if (! is_dir($publicRoot)) {
            return [
                'file_count' => 0,
                'source_bytes' => 0,
            ];
        }

        $rootNormalized = rtrim(str_replace('\\', '/', realpath($publicRoot)), '/');

        $iterator = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($publicRoot, RecursiveDirectoryIterator::SKIP_DOTS),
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

            if (preg_match('#^students/temp_#', $relativePath)) {
                continue;
            }

            $zip->addFile($realPath, 'files/public/'.$relativePath);
            $fileCount++;
            $sourceBytes += (int) $file->getSize();
        }

        return [
            'file_count' => $fileCount,
            'source_bytes' => $sourceBytes,
        ];
    }
}
