<?php

namespace Database\Seeders;

use App\Models\Maintenance;
use Illuminate\Database\Seeder;

class MaintenanceSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        if (! Maintenance::exists()) {
            Maintenance::create([
                'is_enabled' => false,
            ]);
        }
    }
}
