<?php

namespace Tests\Support;

use App\Services\Sms;
use App\Support\Blood;

/** Records texts instead of sending them. */
class FakeSms extends Sms
{
    /** @var list<array{to: string, message: string, purpose: string}> */
    public array $sent = [];

    public function send(string|array $numbers, string $message, string $purpose): int
    {
        $n = 0;
        foreach (array_unique(array_filter(array_map(fn ($x) => Blood::normalizePhone($x), (array) $numbers))) as $to) {
            $this->sent[] = ['to' => $to, 'message' => $message, 'purpose' => $purpose];
            $n++;
        }

        return $n;
    }

    /** @return list<array{to: string, message: string, purpose: string}> */
    public function to(string $phone, ?string $purpose = null): array
    {
        return array_values(array_filter($this->sent, fn ($s) => $s['to'] === $phone && (! $purpose || $s['purpose'] === $purpose)));
    }

    public function lastCode(string $phone): ?string
    {
        foreach (array_reverse($this->to($phone, 'otp')) as $s) {
            if (preg_match('/code is (\d{6})/', $s['message'], $m)) {
                return $m[1];
            }
        }

        return null;
    }
}
