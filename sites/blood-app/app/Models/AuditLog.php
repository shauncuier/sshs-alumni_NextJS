<?php

namespace App\Models;

use App\Support\Client;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuditLog extends Model
{
    protected $guarded = ['id'];

    /** Set once a request has written its own entry, so LogActivity does not add a second one. */
    public static bool $recorded = false;

    protected function casts(): array
    {
        return ['details' => 'array'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public static function record(string $action, ?Model $subject = null, array $details = [], ?int $userId = null, string $result = 'ok'): void
    {
        $request = app()->runningInConsole() && ! app()->runningUnitTests() ? null : request();
        self::create([
            'user_id' => $userId ?? auth()->id(),
            'action' => $action,
            'subject_type' => $subject ? class_basename($subject) : null,
            'subject_id' => $subject?->getKey(),
            'details' => $details ?: null,
            'result' => $result,
            'device' => $request ? Client::device($request) : 'console',
            'ip_hash' => $request ? Client::ipHash($request) : null,
        ]);
        self::$recorded = true;
    }
}
