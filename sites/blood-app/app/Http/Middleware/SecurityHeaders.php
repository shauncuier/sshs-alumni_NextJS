<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

/** Strict CSP: only this site's own scripts (with a per-request nonce), styles, fonts and images. */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $nonce = Vite::useCspNonce();
        $response = $next($request);

        $script = "'self' 'nonce-$nonce'";
        $style = "'self' 'nonce-$nonce'";
        $connect = "'self'";
        if (Vite::isRunningHot()) {
            // Local `npm run dev`: scripts, CSS and HMR come from the Vite server.
            $hot = rtrim((string) file_get_contents(public_path('hot')));
            $ws = preg_replace('#^http#', 'ws', $hot);
            $script .= " $hot";
            $style = "'self' 'unsafe-inline' $hot";
            $connect .= " $hot $ws";
        }

        $response->headers->set('Content-Security-Policy', implode('; ', [
            "default-src 'self'",
            "script-src $script",
            "style-src $style",
            // React style={{...}} props.
            "style-src-attr 'unsafe-inline'",
            "img-src 'self' data:",
            "font-src 'self'".(Vite::isRunningHot() ? ' '.rtrim((string) file_get_contents(public_path('hot'))) : ''),
            "connect-src $connect",
            "form-action 'self'",
            "base-uri 'none'",
            "frame-ancestors 'none'",
            "object-src 'none'",
        ]));
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
        if ($request->isSecure()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000');
        }

        return $response;
    }
}
