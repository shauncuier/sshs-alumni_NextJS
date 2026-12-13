<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** For an email that is not on the list yet: confirms it and opens the donor form. */
class JoinLinkMail extends Mailable
{
    public function __construct(public string $url) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'রক্তদাতা হিসেবে যোগ দিন / Join as a donor — ExSabujian Blood');
    }

    public function content(): Content
    {
        return new Content(text: 'mail.join-link');
    }
}
