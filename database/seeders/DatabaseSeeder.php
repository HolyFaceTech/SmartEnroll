<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            UserSeeder::class,
            StrandSeeder::class,
            SectionSeeder::class,
            SubjectSeeder::class,
            StudentSeeder::class,
            RequestSeeder::class,
            StatusSeeder::class,
            ActivityLogSeeder::class,
            MaintenanceSeeder::class,
            EnrollmentSeeder::class,
            RecycleBinSeeder::class,
        ]);
    }
}
