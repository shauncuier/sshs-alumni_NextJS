<?php

namespace App\Http\Middleware;

use App\Models\AuditLog;
use Closure;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Symfony\Component\HttpFoundation\Response;

/**
 * Writes one audit entry for every action a visitor takes: each form send and button
 * (any non-GET request), plus sign-in links and donors opening their SMS link.
 * Codes, tokens and passwords are never stored.
 */
class LogActivity
{
    /** GET routes that are actions, not page views. */
    private const GET_ACTIONS = ['login.link', 'join.email', 'legacy.manage', 'requests.show', 'admin.camps.export'];

    private const SECRET = ['_token', '_method', 'code', 'token', 'password', 'password_confirmation', 'otp', 'cf-turnstile-response'];

    public function handle(Request $request, Closure $next): Response
    {
        AuditLog::$recorded = false;
        $before = $request->user()?->id;

        $response = $next($request);

        try {
            $this->log($request, $response, $before);
        } catch (\Throwable $e) {
            report($e); // never break the page because the log failed
        }

        return $response;
    }

    private function log(Request $request, Response $response, ?int $before): void
    {
        $route = $request->route();
        $name = $route?->getName();
        if (! $name || AuditLog::$recorded) {
            return;
        }
        $isGet = $request->isMethod('GET') || $request->isMethod('HEAD');
        if ($isGet && ! in_array($name, self::GET_ACTIONS, true)) {
            return;
        }
        // A request page is only an action when a donor opens it from their SMS/email link.
        if ($name === 'requests.show' && ! $route->parameter('token')) {
            return;
        }

        $subject = collect($route->parameters())->first(fn ($p) => $p instanceof Model);
        $details = $this->clean(Arr::except($request->all(), self::SECRET));

        // Only what this request flashed: form errors, or an error message the page shows.
        $session = $request->hasSession() ? $request->session() : null;
        $fresh = $session ? (array) $session->get('_flash.new', []) : [];
        $errors = in_array('errors', $fresh, true) ? $session->get('errors') : null;
        $failed = false;
        if ($errors && method_exists($errors, 'any') && $errors->any()) {
            $failed = true;
            $details['error'] = $errors->getBag('default')->first();
        } elseif (in_array('error', $fresh, true)) {
            $failed = true;
            $details['error'] = (string) $session->get('error');
        }
        if ($response->getStatusCode() >= 400) {
            $failed = true;
            $details['status'] = $response->getStatusCode();
        }
        if ($response->isRedirection()) {
            $to = parse_url((string) $response->headers->get('Location'), PHP_URL_PATH);
            if ($to && $to !== $request->getPathInfo()) {
                $details['went_to'] = $to;
            }
        }

        AuditLog::record($name, $subject, $details, $request->user()?->id ?? $before, $failed ? 'error' : 'ok');
    }

    private function clean(array $input): array
    {
        $out = [];
        foreach ($input as $k => $v) {
            if (is_array($v)) {
                $out[$k] = $this->clean($v);
            } elseif (is_string($v)) {
                $out[$k] = mb_strimwidth($v, 0, 300, '…');
            } elseif (is_scalar($v) || $v === null) {
                $out[$k] = $v;
            } else {
                $out[$k] = '['.get_debug_type($v).']';
            }
        }

        return $out;
    }
}
