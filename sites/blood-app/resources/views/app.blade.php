<!DOCTYPE html>
<html lang="bn">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <meta name="theme-color" content="#06281e">
        <meta name="csp-nonce" content="{{ Vite::cspNonce() }}">
        <meta name="description" content="{{ $description ?? 'প্রাক্তন সবুজিয়ান পরিষদের রক্তদাতা তালিকা: রক্ত খুঁজুন, অনুরোধ পাঠান, রক্তদাতা হোন। Find blood donors, request blood, become a donor.' }}">
        <meta property="og:site_name" content="ExSabujian Blood">
        <meta property="og:title" content="{{ $ogTitle ?? 'রক্তদান · ExSabujian Blood' }}">
        <meta property="og:description" content="{{ $description ?? 'রক্ত খুঁজুন, অনুরোধ পাঠান, রক্তদাতা হোন। Find blood donors and request blood.' }}">
        <meta property="og:type" content="website">

        <link rel="icon" href="/favicon.svg" type="image/svg+xml">

        @fonts

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head>
            <title>{{ $ogTitle ?? 'ExSabujian Blood' }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
