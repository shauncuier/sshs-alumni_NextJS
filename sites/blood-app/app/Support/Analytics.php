<?php

namespace App\Support;

use Illuminate\Http\Request;

/**
 * Google Tag Manager (GA4 inside the container). Off unless services.gtm.id is set,
 * which by default happens only in production.
 *
 * Never loaded on staff pages or on pages whose address holds a secret (SMS reply
 * links, sign-in links), so those addresses never reach Google.
 */
class Analytics
{
    /** Hosts Google's tag needs, per Google's CSP guide for GA4. */
    public const SCRIPT_HOSTS = 'https://www.googletagmanager.com';

    public const IMG_HOSTS = 'https://*.google-analytics.com https://*.googletagmanager.com';

    public const CONNECT_HOSTS = 'https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com';

    /** GA4 property inside the container; used for Google's per-page opt-out flag. */
    public const GA4_ID = 'G-QVZ80RYREM';

    public static function containerId(): ?string
    {
        $id = config('services.gtm.id');

        return is_string($id) && preg_match('/^GTM-[A-Z0-9]+$/', $id) ? $id : null;
    }

    /** The container id when this page may load the tag, else null. */
    public static function gtmFor(Request $request): ?string
    {
        $id = self::containerId();
        if ($id === null) {
            return null;
        }
        $route = $request->route();
        $name = (string) $route?->getName();
        if (str_starts_with($name, 'admin.')
            || in_array($name, ['login.link', 'join.email', 'legacy.manage'], true)
            || ($name === 'requests.show' && $route?->parameter('token'))) {
            return null;
        }

        return $id;
    }
}
