<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Maintenance extends Model
{
    use HasFactory;

    /** Fillable */
    protected $fillable = [
        'is_enabled',
    ];

    /** Convert to True or False */
    protected $casts = [
        'is_enabled' => 'boolean',
    ];
}
