<?php

namespace Tests\Unit;

use App\Http\Middleware\TrustProxies;
use App\Models\Backup;
use App\Models\User;
use App\Services\Backup\FileArchiver;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;
use ZipArchive;

class CoreHelpersUnitTest extends TestCase
{
    public function test_user_full_name_and_age_accessors_format_accurately(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-06-15'));

        try {
            $userWithMiddle = new User([
                'first_name' => 'Juan',
                'middle_name' => 'santos',
                'last_name' => 'Dela Cruz',
                'suffix' => 'Jr.',
                'birthday' => '2000-06-14',
            ]);

            $this->assertSame('Juan S. Dela Cruz Jr.', $userWithMiddle->full_name);
            $this->assertSame(26, $userWithMiddle->age);

            $userUpcomingBirthday = new User([
                'first_name' => 'Maria',
                'middle_name' => '  .  ',
                'last_name' => 'Reyes',
                'suffix' => null,
                'birthday' => '2000-06-16',
            ]);

            $this->assertSame('Maria Reyes', $userUpcomingBirthday->full_name);
            $this->assertSame(25, $userUpcomingBirthday->age);

            $userNoBirthday = new User([
                'first_name' => 'Pedro',
                'last_name' => 'Cruz',
            ]);

            $this->assertSame('Pedro Cruz', $userNoBirthday->full_name);
            $this->assertNull($userNoBirthday->age);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_backup_formatted_size_and_file_exists_accessors(): void
    {
        Storage::fake('local');

        $cases = [
            0 => '0 B',
            512 => '512 B',
            1024 => '1.00 KB',
            1572864 => '1.50 MB',
            2147483648 => '2.00 GB',
        ];

        foreach ($cases as $bytes => $expected) {
            $backup = new Backup(['size_bytes' => $bytes]);
            $this->assertSame($expected, $backup->formatted_size);
        }

        $backup = new Backup([
            'disk' => 'local',
            'path' => 'backups/unit_check.zip',
        ]);

        $this->assertFalse($backup->file_exists);

        Storage::disk('local')->put('backups/unit_check.zip', 'zip-bytes');
        $this->assertTrue($backup->file_exists);
    }

    public function test_trust_proxies_parses_null_wildcards_csv_and_array_configs(): void
    {
        $middleware = new class extends TrustProxies
        {
            public function resolvedProxies(): array|string|null
            {
                return $this->proxies();
            }
        };

        config()->set('app.trusted_proxies', null);
        $this->assertNull($middleware->resolvedProxies());

        config()->set('app.trusted_proxies', '   ');
        $this->assertNull($middleware->resolvedProxies());

        config()->set('app.trusted_proxies', '*');
        $this->assertSame('*', $middleware->resolvedProxies());

        config()->set('app.trusted_proxies', '**');
        $this->assertSame('**', $middleware->resolvedProxies());

        config()->set('app.trusted_proxies', '10.0.0.1, 192.168.1.1 , ');
        $this->assertSame(['10.0.0.1', '192.168.1.1'], $middleware->resolvedProxies());

        config()->set('app.trusted_proxies', ['127.0.0.1']);
        $this->assertSame(['127.0.0.1'], $middleware->resolvedProxies());
    }

    public function test_file_archiver_includes_student_files_and_skips_ignored_and_temp_folders(): void
    {
        $token = Str::lower(Str::random(8));
        $validDir = storage_path("app/private/students/unit_archiver_{$token}");
        $tempDir = storage_path("app/private/students/temp_unit_{$token}");
        $zipPath = storage_path("app/private/unit_archiver_{$token}.zip");

        File::ensureDirectoryExists($validDir, 0755, true);
        File::ensureDirectoryExists($tempDir, 0755, true);
        File::ensureDirectoryExists(dirname($zipPath), 0755, true);

        try {
            File::put("{$validDir}/document.txt", 'valid-backup-content');
            File::put("{$validDir}/.DS_Store", 'mac-metadata');
            File::put("{$tempDir}/scratch.txt", 'temp-should-skip');

            $zip = new ZipArchive;
            $this->assertTrue($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) === true);

            $archiver = new FileArchiver;
            $meta = $archiver->addPublicFilesToZip($zip);
            $zip->close();

            $this->assertGreaterThanOrEqual(1, $meta['file_count']);
            $this->assertGreaterThanOrEqual(strlen('valid-backup-content'), $meta['source_bytes']);

            $verifyZip = new ZipArchive;
            $this->assertTrue($verifyZip->open($zipPath) === true);
            $this->assertNotFalse($verifyZip->locateName("files/students/unit_archiver_{$token}/document.txt"));
            $this->assertFalse($verifyZip->locateName("files/students/unit_archiver_{$token}/.DS_Store"));
            $this->assertFalse($verifyZip->locateName("files/students/temp_unit_{$token}/scratch.txt"));
            $verifyZip->close();
        } finally {
            File::deleteDirectory($validDir);
            File::deleteDirectory($tempDir);
            if (File::exists($zipPath)) {
                File::delete($zipPath);
            }
        }
    }
}
