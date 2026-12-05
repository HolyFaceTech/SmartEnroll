<?php

namespace App\Providers;

use App\Models\ActivityLog;
use App\Models\Request as DocumentRequest;
use App\Models\Student;
use App\Services\Dashboard\DashboardService;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $invalidate = static fn () => DashboardService::bumpCacheVersion();

        ActivityLog::created($invalidate);
        Student::created($invalidate);
        DocumentRequest::created($invalidate);
    }
}
