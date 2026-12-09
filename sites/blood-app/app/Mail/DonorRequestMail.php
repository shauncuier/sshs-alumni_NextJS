<?php

namespace App\Mail;

use App\Models\BloodRequest;
use App\Models\User;
use App\Support\Districts;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** To a donor: someone needs their blood group; the link lets them answer without signing in. */
class DonorRequestMail extends Mailable
{
    public function __construct(public BloodRequest $request, public User $donor, public string $url) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->request->patient_group.' রক্ত দরকার — '.Districts::bangla($this->request->district).' / '.$this->request->patient_group.' blood needed');
    }

    public function content(): Content
    {
        return new Content(text: 'mail.donor-request', with: ['district' => Districts::name($this->request->district)]);
    }
}
