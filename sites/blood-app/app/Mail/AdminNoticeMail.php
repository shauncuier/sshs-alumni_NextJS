<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Short plain notice to the association mailbox (new request, escalation exhausted, ...). */
class AdminNoticeMail extends Mailable
{
    /** @param list<string> $lines */
    public function __construct(public string $title, public array $lines, public ?string $url = null) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: '[Blood] '.$this->title);
    }

    public function content(): Content
    {
        return new Content(text: 'mail.admin-notice');
    }
}
