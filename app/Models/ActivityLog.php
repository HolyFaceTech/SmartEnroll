<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class ActivityLog extends Model
{
    use HasFactory, SoftDeletes;

    /** Fillable */
    protected $fillable = [
        'user_id',
        'action',
        'description',
        'ip_address',
    ];

    /** Relationship for User */
    public function user()
    {
        return $this->belongsTo(User::class)
            ->withTrashed()
            ->withDefault([
                'first_name' => 'Deleted',
                'last_name' => 'User',
            ]);
    }
}
