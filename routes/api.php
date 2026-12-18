<?php

use App\Http\Controllers\ActivityLogController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BackupController;
use App\Http\Controllers\CORController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EnrollmentSettingController;
use App\Http\Controllers\KeepsController;
use App\Http\Controllers\MaintenanceController;
use App\Http\Controllers\PublicController;
use App\Http\Controllers\RecycleBinController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\RequestController;
use App\Http\Controllers\SectionController;
use App\Http\Controllers\SidebarIndicatorController;
use App\Http\Controllers\StatusController;
use App\Http\Controllers\StrandController;
use App\Http\Controllers\StudentController;
use App\Http\Controllers\SubjectController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\VerificationController;
use Illuminate\Support\Facades\Route;

/** Public Endpoints */
Route::group(['prefix' => 'public'], function () {
    // Always accessible (exempt from maintenance block)
    Route::middleware('throttle:public-polling')->group(function () {
        Route::get('/maintenance-status', [MaintenanceController::class, 'getPublicStatus']);
    });

    Route::middleware('throttle:public-read')->group(function () {
        Route::get('/settings', [PublicController::class, 'getSettings']);
        Route::get('/strands', [PublicController::class, 'getStrands']);
    });

    /** Blocked during maintenance mode */
    Route::middleware('maintenance')->group(function () {
        /** About Enrollments */
        Route::middleware('throttle:public-lookup')->group(function () {
            Route::post('/check-lrn', [PublicController::class, 'checkLrn']);
        });
        Route::middleware('throttle:public-enroll')->group(function () {
            Route::post('/enroll', [PublicController::class, 'enrollNew']);
        });

        /** PII-Protected Lookups & Request Form */
        Route::middleware('throttle:public-verify-pii')->group(function () {
            Route::post('/check-status', [PublicController::class, 'checkStatus']);
            Route::post('/verify-request', [PublicController::class, 'verifyForRequest']);
        });
        Route::middleware('throttle:public-request')->group(function () {
            Route::post('/submit-request', [PublicController::class, 'submitRequest']);
        });
    });
});

/** Authentication (Exempt from maintenance middleware; AuthController blocks non-admin logins) */
Route::middleware('throttle:auth-login')->post('/login', [AuthController::class, 'login']);
Route::middleware('throttle:auth-mail')->group(function () {
    Route::post('/email/resend', [AuthController::class, 'resendVerification']);
    Route::post('/forgot-password', [AuthController::class, 'sendResetLinkEmail']);
});
Route::middleware('throttle:auth-reset')->post('/reset-password', [AuthController::class, 'resetPassword']);

/** Private — Always Accessible by Authenticated Users (Exempt from Maintenance Block) */
Route::middleware('auth:sanctum')->group(function () {
    /** Log Out */
    Route::middleware('throttle:portal-write')->post('/logout', [AuthController::class, 'logout']);

    /** Maintenance Mode Control (Admin Only in Controller) */
    Route::middleware('throttle:portal-read')->get('/maintenance', [MaintenanceController::class, 'index']);
    Route::middleware('throttle:portal-critical')->put('/maintenance', [MaintenanceController::class, 'toggleMaintenance']);
});

/** Private — Blocked for Head/Staff During Maintenance (maintenance MUST run before auth:sanctum) */
Route::middleware(['maintenance', 'auth:sanctum'])->group(function () {
    /** Logged-in user info */
    Route::middleware('throttle:portal-read')->get('/user', [AuthController::class, 'me']);

    /** Sidebar Realtime Indicators */
    Route::middleware('throttle:portal-read')->get('/sidebar-indicators', [SidebarIndicatorController::class, 'index']);

    /** Unified Role-Based Dashboard */
    Route::middleware('throttle:portal-read')->prefix('dashboard')->group(function () {
        Route::get('/meta', [DashboardController::class, 'meta']);
        Route::get('/overview', [DashboardController::class, 'overview']);
    });

    /** User */
    Route::middleware('throttle:portal-heavy')->group(function () {
        Route::post('users/import', [UserController::class, 'importUsers']);
        Route::post('users/bulk-delete', [UserController::class, 'bulkDelete']);
    });
    Route::middleware('throttle:portal-read')->group(function () {
        Route::apiResource('users', UserController::class)->only(['index']);
    });
    Route::middleware('throttle:portal-write')->group(function () {
        Route::apiResource('users', UserController::class)->only(['store', 'update', 'destroy']);
    });

    /** Strand */
    Route::middleware('throttle:portal-heavy')->group(function () {
        Route::post('strands/bulk-delete', [StrandController::class, 'bulkDelete']);
        Route::get('strands/export-csv', [StrandController::class, 'exportCsv']);
        Route::get('strands/export-pdf', [StrandController::class, 'exportPdf']);
    });
    Route::middleware('throttle:portal-read')->group(function () {
        Route::apiResource('strands', StrandController::class)->only(['index']);
    });
    Route::middleware('throttle:portal-write')->group(function () {
        Route::apiResource('strands', StrandController::class)->only(['store', 'update', 'destroy']);
    });

    /** Subject */
    Route::middleware('throttle:portal-heavy')->group(function () {
        Route::post('subjects/bulk-delete', [SubjectController::class, 'bulkDelete']);
        Route::post('subjects/import', [SubjectController::class, 'import']);
    });
    Route::middleware('throttle:portal-read')->group(function () {
        Route::apiResource('subjects', SubjectController::class)->only(['index']);
    });
    Route::middleware('throttle:portal-write')->group(function () {
        Route::apiResource('subjects', SubjectController::class)->only(['store', 'update', 'destroy']);
    });

    /** Section */
    Route::middleware('throttle:portal-heavy')->group(function () {
        Route::post('sections/bulk-delete', [SectionController::class, 'bulkDelete']);
        Route::get('sections/export-csv', [SectionController::class, 'exportCsv']);
        Route::get('sections/export-pdf', [SectionController::class, 'exportPdf']);
    });
    Route::middleware('throttle:portal-read')->group(function () {
        Route::apiResource('sections', SectionController::class)->only(['index']);
    });
    Route::middleware('throttle:portal-write')->group(function () {
        Route::apiResource('sections', SectionController::class)->only(['store', 'update', 'destroy']);
    });

    /** Student & COR */
    Route::middleware('throttle:portal-heavy')->group(function () {
        Route::post('students/bulk-delete', [StudentController::class, 'bulkDelete']);
        Route::post('students/import', [StudentController::class, 'importStudents']);
    });
    Route::middleware('throttle:portal-read')->group(function () {
        Route::apiResource('students', StudentController::class)->only(['index']);
        Route::get('students/{id}/cor-data', [CORController::class, 'getCORData']);
    });
    Route::middleware('throttle:portal-write')->group(function () {
        Route::apiResource('students', StudentController::class)->only(['store', 'update', 'destroy']);
        Route::put('students/{id}/status', [StudentController::class, 'changeStatus']);
        Route::post('cor/generate-url', [CORController::class, 'generateUrl']);
    });

    /** Keeps */
    Route::middleware('throttle:portal-read')->group(function () {
        Route::get('keeps', [KeepsController::class, 'index']);
        Route::get('keeps/{id}', [KeepsController::class, 'show']);
    });
    Route::middleware('throttle:portal-heavy')->group(function () {
        Route::post('keeps/{id}/download-zip', [KeepsController::class, 'downloadZip']);
    });
    Route::middleware('throttle:portal-write')->group(function () {
        Route::post('keeps/{id}/delete-files', [KeepsController::class, 'deleteFiles']);
    });

    /** Requests */
    Route::middleware('throttle:portal-heavy')->group(function () {
        Route::post('staff/requests/bulk-delete', [RequestController::class, 'bulkDelete']);
    });
    Route::middleware('throttle:portal-read')->group(function () {
        Route::get('staff/requests', [RequestController::class, 'index']);
    });
    Route::middleware('throttle:portal-write')->group(function () {
        Route::delete('staff/requests/{id}', [RequestController::class, 'destroy']);
        Route::put('staff/requests/{id}/status', [RequestController::class, 'changeStatus']);
    });

    /** System Statuses */
    Route::middleware('throttle:portal-heavy')->group(function () {
        Route::post('statuses/bulk-delete', [StatusController::class, 'bulkDelete']);
    });
    Route::middleware('throttle:portal-read')->group(function () {
        Route::apiResource('statuses', StatusController::class)->only(['index']);
    });
    Route::middleware('throttle:portal-write')->group(function () {
        Route::put('statuses/{id}/status', [StatusController::class, 'changeStatus']);
        Route::apiResource('statuses', StatusController::class)->only(['store', 'update', 'destroy']);
    });

    /** Reports */
    Route::middleware('throttle:portal-read')->group(function () {
        Route::get('/reports/meta', [ReportController::class, 'meta']);
    });
    Route::middleware('throttle:portal-heavy')->group(function () {
        Route::post('/reports/{type}/pdf', [ReportController::class, 'generatePdfUrl']);
        Route::post('/reports/{type}/csv', [ReportController::class, 'exportCsv']);
    });

    /** Enrollment Setting */
    Route::middleware('throttle:portal-read')->group(function () {
        Route::get('/settings', [EnrollmentSettingController::class, 'index']);
    });
    Route::middleware('throttle:portal-write')->group(function () {
        Route::post('/settings', [EnrollmentSettingController::class, 'store']);
        Route::put('/settings', [EnrollmentSettingController::class, 'update']);
        Route::delete('/settings/{id?}', [EnrollmentSettingController::class, 'destroy']);
    });

    /** Activity Logs */
    Route::middleware('throttle:portal-read')->group(function () {
        Route::get('/activity-logs', [ActivityLogController::class, 'index']);
        Route::get('/activity-logs/count', [ActivityLogController::class, 'countByDateRange']);
    });
    Route::middleware('throttle:portal-heavy')->group(function () {
        Route::post('/activity-logs/export-csv', [ActivityLogController::class, 'exportCsv']);
        Route::post('/activity-logs/bulk-delete', [ActivityLogController::class, 'bulkDelete']);
        Route::post('/activity-logs/prune', [ActivityLogController::class, 'prune']);
    });

    /** Recycle Bin */
    Route::middleware('throttle:portal-read')->group(function () {
        Route::get('/recycle-bin', [RecycleBinController::class, 'index']);
    });
    Route::middleware('throttle:portal-write')->group(function () {
        Route::post('/recycle-bin/restore', [RecycleBinController::class, 'restore']);
    });
    Route::middleware('throttle:portal-heavy')->group(function () {
        Route::post('/recycle-bin/prune', [RecycleBinController::class, 'prune']);
        Route::delete('/recycle-bin/force-delete', [RecycleBinController::class, 'forceDelete']);
    });

    /** System Backups */
    Route::middleware('throttle:portal-heavy')->group(function () {
        Route::post('backups/bulk-delete', [BackupController::class, 'bulkDelete']);
        Route::post('backups/prune', [BackupController::class, 'prune']);
    });
    Route::middleware('throttle:portal-read')->group(function () {
        Route::get('backups', [BackupController::class, 'index']);
        Route::get('backups/{id}', [BackupController::class, 'show']);
    });
    Route::middleware('throttle:portal-write')->group(function () {
        Route::post('backups/{id}/download-url', [BackupController::class, 'generateDownloadUrl']);
        Route::delete('backups/{id}', [BackupController::class, 'destroy']);
    });
    Route::middleware('throttle:portal-critical')->group(function () {
        Route::post('backups', [BackupController::class, 'store']);
    });
});

/**
 * Public but Secured by Signatories
 */

/** Print COR */
Route::get('/print/cor/{id}', [CORController::class, 'printCOR'])
    ->name('cor.print')
    ->middleware(['throttle:signed-downloads', 'signed']);

/** Download Strand Masterlist */
Route::get('/download/strand-masterlist/{strand}', [StrandController::class, 'downloadStrandMasterlist'])
    ->name('strand.masterlist.download')
    ->middleware(['throttle:signed-downloads', 'signed']);

/** Download Section Masterlist */
Route::get('/download/section-masterlist/{section}', [SectionController::class, 'downloadSectionMasterlist'])
    ->name('section.masterlist.download')
    ->middleware(['throttle:signed-downloads', 'signed']);

/** Download Formal Report PDF */
Route::get('/download/report/{token}', [ReportController::class, 'downloadPdf'])
    ->name('reports.download.pdf')
    ->middleware(['throttle:signed-downloads', 'signed']);

/** Stream Private Student Requirement File */
Route::get('/files/student/{student}/{type}', [KeepsController::class, 'streamFile'])
    ->name('students.file.stream')
    ->middleware(['throttle:signed-media', 'signed']);

/** Download System Backup */
Route::get('/download/backup/{backup}', [BackupController::class, 'download'])
    ->name('backups.download')
    ->middleware(['throttle:signed-downloads', 'signed']);

/** Email Verification */
Route::get('/email/verify/{id}/{hash}', [VerificationController::class, 'verify'])
    ->name('verification.verify.api')
    ->middleware('throttle:auth-verify-link');
