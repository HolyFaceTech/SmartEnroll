<?php

namespace Database\Seeders;

use App\Models\Section;
use App\Models\Strand;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class StagingVolumeSeeder extends Seeder
{
    private const CHUNK_SIZE = 500;

    public function run(): void
    {
        if (app()->isProduction()) {
            $this->command?->error('Blocked: StagingVolumeSeeder cannot run in production.');

            return;
        }

        DB::connection()->disableQueryLog();

        $studentCount = max(0, (int) env('LOAD_STUDENTS', 10000));
        $requestCount = max(0, (int) env('LOAD_REQUESTS', 15000));
        $logCount = max(0, (int) env('LOAD_LOGS', 100000));

        $strands = Strand::pluck('id')->all();
        $sections = Section::select('id', 'strand_id', 'grade_level')->get();
        $userIds = User::pluck('id')->all();

        if (empty($strands) || $sections->isEmpty() || empty($userIds)) {
            $this->command?->error('Run base seeders first (UserSeeder, StrandSeeder, SectionSeeder, EnrollmentSeeder).');

            return;
        }

        $now = now();
        $statuses = ['enrolled', 'enrolled', 'enrolled', 'pending', 'on hold', 'graduate', 'drop out', 'released'];
        $reqStatuses = ['pending', 'processing', 'done', 'released'];
        $reqTypes = ['Certificate of Enrollment', 'Form 137', 'Good Moral Certificate', 'Copy of Grades'];
        $logActions = ['login', 'logout', 'create', 'update', 'delete', 'export_pdf', 'export_csv'];
        $schoolYears = ['2024-2025', '2025-2026', '2026-2027'];

        $startTime = microtime(true);
        $studentIds = [];

        $maxLoadLrn = DB::table('students')
            ->where('lrn', 'like', '90%')
            ->where('email', 'like', 'loadtest_%@staging.test')
            ->max('lrn');

        $autoOffset = $maxLoadLrn ? (int) substr((string) $maxLoadLrn, 2) : 0;
        $startOffset = max((int) env('LOAD_OFFSET', 0), $autoOffset);

        // 1. Seed Students + Profile + Academic + Family + Requirement in batches
        $this->command?->info("Seeding {$studentCount} students...");
        $studentBatch = [];
        $profileBatch = [];
        $academicBatch = [];
        $familyBatch = [];
        $requirementBatch = [];

        for ($i = 1; $i <= $studentCount; $i++) {
            $seq = $startOffset + $i;
            $studentId = (string) Str::uuid();
            $studentIds[] = $studentId;
            $status = $statuses[$i % count($statuses)];
            $section = $sections[$i % $sections->count()];
            $isDeleted = ($i % 20 === 0); // 5% soft-deleted for Recycle Bin testing
            $daysAgo = $i % 90;
            $createdAt = $now->copy()->subDays($daysAgo)->toDateTimeString();
            $deletedAt = $isDeleted ? $now->copy()->subDays($i % 45)->toDateTimeString() : null;

            $studentBatch[] = [
                'id' => $studentId,
                'student_number' => $status === 'enrolled' ? 'LT-'.str_pad((string) $seq, 6, '0', STR_PAD_LEFT) : null,
                'lrn' => sprintf('90%010d', $seq),
                'first_name' => 'Student'.$seq,
                'last_name' => 'LoadTest'.($seq % 1000),
                'middle_name' => 'Sample',
                'suffix' => null,
                'email' => "loadtest_{$seq}@staging.test",
                'contact_number' => '0917'.str_pad((string) ($seq % 10000000), 7, '0', STR_PAD_LEFT),
                'status' => $status,
                'previous_status' => null,
                'released_by' => null,
                'released_at' => null,
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
                'deleted_at' => $deletedAt,
            ];

            $profileBatch[] = [
                'id' => (string) Str::uuid(),
                'student_id' => $studentId,
                'date_of_birth' => '2009-05-10',
                'gender' => $i % 2 === 0 ? 'Male' : 'Female',
                'place_of_birth' => 'Rodriguez, Rizal',
                'citizenship' => 'Filipino',
                'civil_status' => 'Single',
                'religion' => 'Catholic',
                'home_address' => "Block {$i} Sample Street, San Jose",
                'provincial_address' => null,
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ];

            $academicBatch[] = [
                'id' => (string) Str::uuid(),
                'student_id' => $studentId,
                'current_school_attended' => 'San Jose National High School',
                'strand_id' => $section->strand_id ?? $strands[$i % count($strands)],
                'section_id' => $status === 'enrolled' ? $section->id : null,
                'grade_level' => (string) $section->grade_level,
                'term' => (['1st', '2nd', '3rd'])[$i % 3],
                'school_year' => $schoolYears[$i % count($schoolYears)],
                'learning_modality' => $i % 4 === 0 ? 'Modular' : 'Face-to-Face',
                'general_average' => 80 + ($i % 19),
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ];

            $familyBatch[] = [
                'id' => (string) Str::uuid(),
                'student_id' => $studentId,
                'father_name' => 'Father '.$i,
                'father_occupation' => 'Employee',
                'father_contact' => '09180000001',
                'mother_name' => 'Mother '.$i,
                'mother_occupation' => 'Employee',
                'mother_contact' => '09180000002',
                'guardian_name' => 'Guardian '.$i,
                'guardian_occupation' => 'Employee',
                'guardian_contact' => '09180000003',
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ];

            $requirementBatch[] = [
                'id' => (string) Str::uuid(),
                'student_id' => $studentId,
                'hard_copies' => json_encode(['psa' => $i % 2 === 0]),
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ];

            if (count($studentBatch) >= self::CHUNK_SIZE) {
                DB::table('students')->insert($studentBatch);
                DB::table('student_profiles')->insert($profileBatch);
                DB::table('student_academics')->insert($academicBatch);
                DB::table('student_families')->insert($familyBatch);
                DB::table('student_requirements')->insert($requirementBatch);
                $studentBatch = $profileBatch = $academicBatch = $familyBatch = $requirementBatch = [];
            }
        }

        if (! empty($studentBatch)) {
            DB::table('students')->insert($studentBatch);
            DB::table('student_profiles')->insert($profileBatch);
            DB::table('student_academics')->insert($academicBatch);
            DB::table('student_families')->insert($familyBatch);
            DB::table('student_requirements')->insert($requirementBatch);
        }

        // 2. Seed Document Requests in batches
        if (! empty($studentIds) && $requestCount > 0) {
            $this->command?->info("Seeding {$requestCount} requests...");
            $reqBatch = [];

            for ($i = 1; $i <= $requestCount; $i++) {
                $status = $reqStatuses[$i % count($reqStatuses)];
                $createdAt = $now->copy()->subDays($i % 60)->toDateTimeString();

                $reqBatch[] = [
                    'id' => (string) Str::uuid(),
                    'student_id' => $studentIds[$i % count($studentIds)],
                    'user_id' => $userIds[$i % count($userIds)],
                    'type' => $reqTypes[$i % count($reqTypes)],
                    'purpose' => 'Staging load test request #'.$i,
                    'status' => $status,
                    'previous_status' => null,
                    'released_at' => $status === 'released' ? $createdAt : null,
                    'claimed_at' => $status === 'released' ? $createdAt : null,
                    'claimed_by' => $status === 'released' ? 'Guardian' : null,
                    'created_at' => $createdAt,
                    'updated_at' => $createdAt,
                    'deleted_at' => ($i % 15 === 0) ? $now->copy()->subDays($i % 45)->toDateTimeString() : null,
                ];

                if (count($reqBatch) >= self::CHUNK_SIZE) {
                    DB::table('requests')->insert($reqBatch);
                    $reqBatch = [];
                }
            }

            if (! empty($reqBatch)) {
                DB::table('requests')->insert($reqBatch);
            }
        }

        // 3. Seed Activity Logs in batches of 1,000
        if ($logCount > 0) {
            $this->command?->info("Seeding {$logCount} activity logs...");
            $logBatch = [];

            for ($i = 1; $i <= $logCount; $i++) {
                $createdAt = $now->copy()->subMinutes($i % 129600)->toDateTimeString();
                $isDeleted = ($i % 3 === 0); // ~33% soft-deleted to stress-test Recycle Bin

                $logBatch[] = [
                    'user_id' => $userIds[$i % count($userIds)],
                    'action' => $logActions[$i % count($logActions)],
                    'description' => "Staging audit entry #{$i}",
                    'ip_address' => '192.0.2.'.(($i % 250) + 1),
                    'created_at' => $createdAt,
                    'updated_at' => $createdAt,
                    'deleted_at' => $isDeleted ? $now->copy()->subDays($i % 45)->toDateTimeString() : null,
                ];

                if (count($logBatch) >= 1000) {
                    DB::table('activity_logs')->insert($logBatch);
                    $logBatch = [];
                }
            }

            if (! empty($logBatch)) {
                DB::table('activity_logs')->insert($logBatch);
            }
        }

        $elapsed = round(microtime(true) - $startTime, 2);
        $this->command?->info("StagingVolumeSeeder finished in {$elapsed}s.");
    }
}
