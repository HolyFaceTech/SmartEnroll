<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Backup extends Model
{
    use HasFactory;

    /** Fillable */
    protected $fillable = [
        'filename',
        'type',
        'disk',
        'path',
        'size_bytes',
        'checksum_sha256',
        'notes',
        'manifest',
        'user_id',
    ];

    /** Casts */
    protected $casts = [
        'manifest' => 'array',
        'size_bytes' => 'integer',
    ];

    /** Appended Attributes */
    protected $appends = [
        'formatted_size',
        'file_exists',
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

    /** Human-Readable Size */
    public function getFormattedSizeAttribute(): string
    {
        $bytes = (int) $this->size_bytes;

        if ($bytes <= 0) {
            return '0 B';
        }

        $units = ['B', 'KB', 'MB', 'GB', 'TB'];
        $power = min((int) floor(log($bytes, 1024)), count($units) - 1);

        return number_format($bytes / (1024 ** $power), $power === 0 ? 0 : 2).' '.$units[$power];
    }

    /** Verify Physical Archive Presence */
    public function getFileExistsAttribute(): bool
    {
        if (! $this->disk || ! $this->path) {
            return false;
        }

        return Storage::disk($this->disk)->exists($this->path);
    }
}
