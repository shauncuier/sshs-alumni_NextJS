<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class LoginLinkMail extends Mailable
{
    public function __construct(public User $user, public string $url) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'সাইন ইন লিংক / Your sign-in link — ExSabujian Blood');
    }

    public function content(): Content
    {
        return new Content(text: 'mail.login-link');
    }
}
