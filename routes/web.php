<?php

use Illuminate\Support\Facades\Route;

/** Loads of React App for all not API Routes */
Route::get('/{any}', function () {
    return view('welcome');
})->where('any', '^(?!api(?:/|$)).*$');
