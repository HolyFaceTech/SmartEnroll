<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Throwable;

class UserCredentials extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 3;

    public array $backoff = [10, 30, 60];

    public bool $deleteWhenMissingModels = true;

    public $user;

    public $verificationUrl;

    public $setupPasswordUrl;

    /**
     * Create a new message instance.
     */
    public function __construct(User $user, string $verificationUrl, ?string $setupPasswordUrl = null)
    {
        $this->user = $user;
        $this->verificationUrl = $verificationUrl;
        $this->setupPasswordUrl = $setupPasswordUrl;
        $this->afterCommit();
    }

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Welcome to SmartEnroll - Activate Your Account'
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        return new Content(
            view: 'emails.user_credentials'
        );
    }

    /**
     * Get the attachments for the message.
     */
    public function attachments(): array
    {
        return [];
    }

    /**
     * Handle a job failure.
     */
    public function failed(Throwable $exception): void
    {
        $email = $this->user?->email ?? 'unknown';
        Log::error("UserCredentials Queue Failed for {$email}: ".$exception->getMessage());
    }
}
