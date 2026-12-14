<?php

use App\Models\BloodRequest;

it('loads no Google tag outside production', function () {
    $res = $this->get('/');
    expect($res->getContent())->not->toContain('googletagmanager')
        ->and($res->headers->get('Content-Security-Policy'))->not->toContain('google');
});

it('loads Google Tag Manager on public pages when switched on', function () {
    config(['services.gtm.id' => 'GTM-K2KSDTJ9']);

    $res = $this->get('/');
    expect($res->getContent())->toContain('gtm.js?id=GTM-K2KSDTJ9')
        ->and($res->getContent())->toContain('ga-disable-G-QVZ80RYREM');
    $csp = $res->headers->get('Content-Security-Policy');
    expect($csp)->toContain("script-src 'self' 'nonce-")
        ->and($csp)->toContain('https://www.googletagmanager.com')
        ->and($csp)->toContain('connect-src \'self\' https://*.google-analytics.com');
});

it('keeps staff pages and secret SMS links away from Google', function () {
    config(['services.gtm.id' => 'GTM-K2KSDTJ9']);
    $r = BloodRequest::create(requestData(['code' => 'GT12CD']));

    $this->get('/r/GT12CD')->assertSee('gtm.js?id=', false);
    $this->get('/r/GT12CD/secret-token')->assertDontSee('googletagmanager', false);
    $this->actingAs(person(['role' => 'admin']))->get('/admin')->assertOk()->assertDontSee('googletagmanager', false);
});

it('ignores a malformed container id', function () {
    config(['services.gtm.id' => 'GTM-x"><script>']);
    expect($this->get('/')->getContent())->not->toContain('googletagmanager');
});
