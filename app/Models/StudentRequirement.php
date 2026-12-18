<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\URL;

class StudentRequirement extends Model
{
    use HasFactory, HasUuids;

    public const STORAGE_DISK = 'local';

    public const FILE_COLUMNS = [
        'psa',
        'form_137',
        'good_moral',
        'diploma',
        'form_138',
        'photo_2x2',
    ];

    /** Fillable */
    protected $fillable = [
        'student_id',
        'hard_copies',
        'psa',
        'form_137',
        'good_moral',
        'diploma',
        'form_138',
        'photo_2x2',
    ];

    /** Convert to Array Format */
    protected $casts = [
        'hard_copies' => 'array',
    ];

    /** Append temporary signed file URLs for authenticated portal responses */
    protected $appends = [
        'file_urls',
    ];

    /** Relationship for Student */
    public function student()
    {
        return $this->belongsTo(Student::class);
    }

    /** Generate a temporary signed streaming URL for a specific requirement column */
    public function signedFileUrl(string $column, int $ttlMinutes = 30): ?string
    {
        if (! in_array($column, self::FILE_COLUMNS, true)) {
            return null;
        }

        if (empty($this->$column) || empty($this->student_id)) {
            return null;
        }

        return URL::temporarySignedRoute(
            'students.file.stream',
            now()->addMinutes($ttlMinutes),
            [
                'student' => $this->student_id,
                'type' => $column,
            ]
        );
    }

    /** Map all requirement columns to temporary signed URLs */
    public function getFileUrlsAttribute(): array
    {
        $urls = [];

        foreach (self::FILE_COLUMNS as $column) {
            $urls[$column] = $this->signedFileUrl($column);
        }

        return $urls;
    }
}
