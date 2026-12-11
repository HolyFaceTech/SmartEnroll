<?php

namespace App\Models;

use App\Mail\ResetPassword;
use App\Mail\VerifyEmail;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasApiTokens, HasFactory, HasUuids, Notifiable, SoftDeletes;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'first_name',
        'last_name',
        'middle_name',
        'suffix',
        'email',
        'password',
        'role',
        'status',
        'contact_number',
        'birthday',
        'gender',
        'login_at',
        'email_verified_at',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'birthday' => 'date',
            'login_at' => 'datetime',
        ];
    }

    /** Custom Email Verification */
    public function sendEmailVerificationNotification()
    {
        $verificationUrl = URL::temporarySignedRoute(
            'verification.verify.api',
            Carbon::now()->addMinutes(Config::get('auth.verification.expire', 60)),
            [
                'id' => $this->getKey(),
                'hash' => sha1($this->getEmailForVerification()),
            ]
        );

        Mail::to($this->email)->queue(new VerifyEmail($this, $verificationUrl));
    }

    /** Custom Reset Password */
    public function sendPasswordResetNotification($token)
    {
        $frontendUrl = rtrim(config('app.frontend_url'), '/');
        $resetUrl = $frontendUrl.'/password-reset/'.$token.'?email='.urlencode($this->email);

        Mail::to($this->email)->queue(new ResetPassword($this, $resetUrl));
    }

    /** Get Fullname */
    public function getFullNameAttribute(): string
    {
        $cleanMiddle = trim((string) $this->middle_name, " \t\n\r\0\x0B.");
        $middleInitial = $cleanMiddle !== ''
            ? mb_strtoupper(mb_substr($cleanMiddle, 0, 1)).'.'
            : '';

        return collect([
            trim((string) $this->first_name),
            $middleInitial,
            trim((string) $this->last_name),
            trim((string) $this->suffix),
        ])->filter()->implode(' ');
    }

    /** Automatic Compute Age */
    public function getAgeAttribute()
    {
        if ($this->birthday) {
            return Carbon::parse($this->birthday)->age;
        }

        return null;
    }
}
