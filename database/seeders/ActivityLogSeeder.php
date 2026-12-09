<?php

namespace Database\Seeders;

use App\Models\ActivityLog;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class ActivityLogSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $users = User::all();

        if ($users->isEmpty()) {
            $this->command?->warn('No users found. Please run UserSeeder first.');

            return;
        }

        $mainAdmin = $users->firstWhere('email', 'admin@smartenroll.com') ?? $users->first();
        $mainHead = $users->firstWhere('email', 'head@smartenroll.com') ?? $users->first();
        $mainStaff = $users->firstWhere('email', 'staff@smartenroll.com') ?? $users->first();

        $otherUsers = $users->reject(function ($user) use ($mainAdmin, $mainHead, $mainStaff) {
            return in_array($user->id, [$mainAdmin->id, $mainHead->id, $mainStaff->id], true);
        })->values();

        if ($otherUsers->isEmpty()) {
            $otherUsers = $users->values();
        }

        $templates = [
            ['action' => 'login', 'description' => 'Logged into the system (admin)'],
            ['action' => 'logout', 'description' => 'Logged out of the system'],
            ['action' => 'verify_email', 'description' => 'Verified account email address'],
            ['action' => 'resend_verification', 'description' => 'Requested a new email verification link'],
            ['action' => 'forgot_password', 'description' => 'Requested a password reset link'],
            ['action' => 'reset_password', 'description' => 'Reset account password'],
            ['action' => 'create', 'description' => 'Created student: Juan Dela Cruz (LRN: 123456789012)'],
            ['action' => 'update', 'description' => 'Updated student status to ENROLLED: Maria Clara (LRN: 109876543210)'],
            ['action' => 'delete', 'description' => 'Deleted subject: ENG101'],
            ['action' => 'bulk_delete', 'description' => 'Bulk deleted 5 document request(s)'],
            ['action' => 'restore', 'description' => 'Restored from recycle bin: 2 subjects'],
            ['action' => 'force_delete', 'description' => 'Permanently deleted from recycle bin: 1 sections'],
            ['action' => 'maintenance', 'description' => 'Enabled maintenance mode (Auto-logged out 2 active Head/Staff session(s))'],
            ['action' => 'download', 'description' => 'Downloaded system backup: smartenroll_full_2026-12-09.zip'],
            ['action' => 'import_csv', 'description' => 'Imported 25 student(s) via CSV'],
            ['action' => 'export_csv', 'description' => 'Exported CSV masterlist for strand: STEM'],
            ['action' => 'export_pdf', 'description' => 'Exported PDF COR for student: Pedro Penduko (LRN: 112233445566)'],
            ['action' => 'export_zip', 'description' => 'Exported ZIP (4 file(s)) for student: Ana Reyes (LRN: 102030405060)'],
            ['action' => 'create', 'description' => 'Created section: STEM-11A'],
            ['action' => 'update', 'description' => 'Updated enrollment schedule: SY 2026-2027 (1st Term)'],
            ['action' => 'delete', 'description' => 'Deleted keep file for student: Jose Rizal (LRN: 100000000001)'],
            ['action' => 'export_pdf', 'description' => 'Exported PDF report: Complete School-Wide Masterlist'],
            ['action' => 'import_csv', 'description' => 'Imported 12 subject(s) via CSV'],
            ['action' => 'update', 'description' => 'Updated user account: Gabriela Silang'],
            ['action' => 'create', 'description' => 'Created strand: HUMSS'],
        ];

        $ipPool = [
            '127.0.0.1',
            '192.168.1.10',
            '192.168.1.24',
            '192.168.1.45',
            '192.168.1.88',
            '10.0.0.15',
            '112.198.68.12',
            '180.190.42.99',
        ];

        $timeSlots = [
            [0, 5, 12],
            [8, 15, 30],
            [10, 42, 0],
            [13, 20, 45],
            [16, 5, 10],
            [23, 55, 50],
        ];

        $now = Carbon::now();
        $logs = [];

        for ($i = 0; $i < 60; $i++) {
            if ($i >= 58) {
                $userId = null;
            } elseif ($i % 5 === 0) {
                $userId = $mainAdmin->id;
            } elseif ($i % 5 === 1) {
                $userId = $mainHead->id;
            } elseif ($i % 5 === 2) {
                $userId = $mainStaff->id;
            } else {
                $userId = $otherUsers->get($i % $otherUsers->count())->id;
            }

            $template = $templates[$i % count($templates)];
            $daysAgo = (int) floor($i * 1.5);
            [$hour, $minute, $second] = $timeSlots[$i % count($timeSlots)];

            $timestamp = $daysAgo === 0
                ? $now->copy()->subMinutes(($i + 1) * 5)
                : $now->copy()->subDays($daysAgo)->setTime($hour, $minute, $second);

            $logs[] = [
                'user_id' => $userId,
                'action' => $template['action'],
                'description' => $template['description'],
                'ip_address' => $ipPool[$i % count($ipPool)],
                'created_at' => $timestamp->format('Y-m-d H:i:s'),
                'updated_at' => $timestamp->format('Y-m-d H:i:s'),
                'deleted_at' => null,
            ];
        }

        usort($logs, fn ($a, $b) => strcmp($a['created_at'], $b['created_at']));

        ActivityLog::insert($logs);
    }
}
