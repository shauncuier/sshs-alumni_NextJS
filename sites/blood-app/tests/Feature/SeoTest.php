<?php

it('gives the home page a title, description, canonical link, share image and FAQ data', function () {
    $html = $this->get('/')->assertOk()->getContent();

    expect($html)
        ->toContain('<title>জরুরি রক্ত খুঁজুন, রক্ত দিন · ExSabujian Blood</title>')
        ->toContain('<meta name="description" content="জরুরি রক্ত দরকার?')
        ->toContain('<link rel="canonical" href="'.url('/').'">')
        ->toContain('<meta property="og:image" content="'.url('/og-image.png').'">')
        ->toContain('<meta name="robots" content="index, follow')
        ->toContain('"@type":"FAQPage"')
        ->toContain('<noscript>');
});

it('keeps private pages out of search results', function () {
    $this->actingAs(donor())->get('/me')->assertOk()->assertSee('<meta name="robots" content="noindex, nofollow">', false);
    auth()->logout();
    $this->get('/login')->assertSee('noindex, nofollow', false);
});

it('gives each public page its own title', function () {
    $this->get('/donors')->assertSee('<title>রক্তদাতা খুঁজুন · ExSabujian Blood</title>', false);
    $this->get('/eligibility')->assertSee('কে রক্ত দিতে পারেন · ExSabujian Blood', false);
});

it('serves a sitemap of public pages only', function () {
    $res = $this->get('/sitemap.xml')->assertOk()->assertHeader('Content-Type', 'application/xml; charset=utf-8');
    expect($res->getContent())
        ->toContain('<loc>'.url('/').'</loc>')
        ->toContain('<loc>'.url('/requests/new').'</loc>')
        ->not->toContain('/admin')
        ->not->toContain('/me');
});

it('sends the home page what the new sections need', function () {
    $this->get('/')->assertInertia(fn ($p) => $p->component('home')
        ->has('faq', 6)
        ->where('compatible.O-', ['O-'])
        ->where('compatible.AB+', fn ($g) => count($g) === 8)
        ->has('districts')
        ->where('defaultDistrict', config('blood.default_district')));
});
