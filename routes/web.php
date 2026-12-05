<?php

use App\Http\Controllers\VerificationController;
use Illuminate\Support\Facades\Route;

Route::get('/email/verify/{id}/{hash}', [VerificationController::class, 'verify'])
    ->middleware(['signed'])
    ->name('verification.verify');

Route::get('/password-reset/{token}', function () {
    return view('welcome');
})->name('password.reset');

/** Loads of React App for all not API Routes */
Route::get('/{any}', function () {
    return view('welcome');
})->where('any', '^(?!api(?:/|$)).*$');
