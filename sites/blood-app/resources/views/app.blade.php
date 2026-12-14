<!DOCTYPE html>
<html lang="bn">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <meta name="theme-color" content="#064b2e">
        <meta name="csp-nonce" content="{{ Vite::cspNonce() }}">
        @php($seo = \App\Support\Seo::forRoute(request()->route()?->getName()))
        <meta name="description" content="{{ $description ?? $seo['description'] }}">
        <meta name="robots" content="{{ $seo['robots'] }}">
        <link rel="canonical" href="{{ $seo['canonical'] }}">
        <meta property="og:site_name" content="ExSabujian Blood">
        <meta property="og:title" content="{{ $ogTitle ?? $seo['title'] }}">
        <meta property="og:description" content="{{ $description ?? $seo['description'] }}">
        <meta property="og:type" content="website">
        <meta property="og:url" content="{{ $seo['canonical'] }}">
        <meta property="og:locale" content="bn_BD">
        <meta property="og:locale:alternate" content="en_US">
        <meta property="og:image" content="{{ $seo['image'] }}">
        <meta property="og:image:width" content="1200">
        <meta property="og:image:height" content="630">
        <meta property="og:image:alt" content="ExSabujian Blood: জরুরি রক্ত খুঁজুন, রক্ত দিন">
        <meta name="twitter:card" content="summary_large_image">
        @if ($jsonLd = \App\Support\Seo::jsonLdFor(request()->route()?->getName()))
            <script type="application/ld+json" nonce="{{ Vite::cspNonce() }}">{!! $jsonLd !!}</script>
        @endif

        @if ($gtm = \App\Support\Analytics::gtmFor(request()))
            {{-- Google Tag Manager. Staff pages and secret links (SMS reply links) are never sent to Google. --}}
            <script nonce="{{ Vite::cspNonce() }}">
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                (function () {
                    var hidden = /^\/(admin(\/|$)|r\/[^\/]+\/[^\/]+)/;
                    var set = function (path) { window['ga-disable-{{ \App\Support\Analytics::GA4_ID }}'] = hidden.test(path); };
                    set(location.pathname);
                    document.addEventListener('inertia:before', function (e) { set(new URL(e.detail.visit.url, location.href).pathname); });
                    document.addEventListener('inertia:navigate', function () { set(location.pathname); });
                    addEventListener('popstate', function () { set(location.pathname); });
                })();
                dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
            </script>
            <script async nonce="{{ Vite::cspNonce() }}" src="https://www.googletagmanager.com/gtm.js?id={{ $gtm }}"></script>
        @endif

        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="alternate" type="text/markdown" href="/llms.txt" title="Site summary for AI agents">

        @fonts

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head>
            <title>{{ $ogTitle ?? $seo['title'] }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
        <noscript>
            <h1>{{ $seo['title'] }}</h1>
            <p>{{ $seo['description'] }}</p>
            <p><a href="/requests/new">রক্তের অনুরোধ পাঠান · Request blood</a> · <a href="/donors">রক্তদাতা খুঁজুন · Find donors</a> · <a href="/join">রক্তদাতা হোন · Become a donor</a> · <a href="/eligibility">কে রক্ত দিতে পারেন</a></p>
            <p><a href="/about">আমাদের কথা · About us</a> · <a href="/contact">যোগাযোগ · Contact</a> · <a href="/terms">শর্তাবলি ও গোপনীয়তা · Terms and privacy</a></p>
        </noscript>
    </body>
</html>
