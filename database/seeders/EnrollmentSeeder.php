<?php

namespace Database\Seeders;

use App\Models\EnrollmentSetting;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class EnrollmentSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $data = [
            'start_date' => Carbon::now()->startOfMonth()->toDateString(),
            'end_date' => Carbon::now()->endOfMonth()->toDateString(),
            'school_year' => '2026-2027',
            'term' => '1st',
        ];

        $setting = EnrollmentSetting::first();

        if ($setting) {
            $setting->update($data);
        } else {
            EnrollmentSetting::create($data);
        }
    }
}
