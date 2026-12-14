<?php

use App\Models\BloodBank;
use App\Models\BloodRequest;

function mcp(string $method, array $params = [], int $id = 1)
{
    return test()->postJson('/mcp', ['jsonrpc' => '2.0', 'id' => $id, 'method' => $method, 'params' => $params]);
}

it('has about, contact and terms pages, linked from every page', function () {
    $this->get('/about')->assertOk()->assertInertia(fn ($p) => $p->component('info')->where('page.key', 'about'));
    $this->get('/contact')->assertOk()->assertSee('info@exsabujian.org', false);
    $this->get('/terms')->assertOk()->assertInertia(fn ($p) => $p->where('page.title.1', 'Terms and privacy'));
    $this->get('/privacy')->assertRedirect('/terms');

    $home = $this->get('/')->getContent();
    expect($home)->toContain('href="/about"')->toContain('href="/contact"')->toContain('href="/terms"');
});

it('describes the association with an Organization node and sameAs links', function () {
    $html = $this->get('/')->getContent();
    preg_match('#<script type="application/ld\+json"[^>]*>(.*?)</script>#s', $html, $m);
    $org = collect(json_decode($m[1], true)['@graph'])->first(fn ($n) => in_array('Organization', (array) $n['@type'], true));

    expect($org)->not->toBeNull()
        ->and($org['sameAs'])->toContain('https://www.exsabujian.org')
        ->and($org['email'])->toBe('info@exsabujian.org');
    expect($this->get('/contact')->getContent())->toContain('"ContactPage"');
});

it('serves llms.txt and Markdown pages to agents, HTML to browsers', function () {
    donor(['blood_group' => 'AB+']);

    $this->get('/llms.txt')->assertOk()->assertHeader('Content-Type', 'text/markdown; charset=utf-8')
        ->assertSee('# ExSabujian Blood', false)->assertSee('AB+: 1', false)->assertSee(url('/mcp'), false);

    $md = $this->get('/', ['Accept' => 'text/markdown']);
    $md->assertOk()->assertHeader('Content-Type', 'text/markdown; charset=utf-8')->assertHeader('Vary', 'Accept');
    expect($md->getContent())->toStartWith('# ExSabujian Blood')->not->toContain('<html');

    $this->get('/terms', ['Accept' => 'text/markdown'])->assertSee('## আমরা কী তথ্য রাখি / What we keep', false);

    $html = $this->get('/', ['Accept' => 'text/html']);
    expect($html->headers->get('Content-Type'))->toContain('text/html')
        ->and($html->headers->get('Vary'))->toContain('Accept');
});

it('declares content signals and dates every sitemap entry', function () {
    expect(file_get_contents(public_path('robots.txt')))->toContain('Content-Signal: search=yes, ai-input=yes, ai-train=no');

    $xml = simplexml_load_string($this->get('/sitemap.xml')->getContent());
    $locs = [];
    foreach ($xml->url as $u) {
        expect((string) $u->lastmod)->toMatch('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/');
        $locs[] = (string) $u->loc;
    }
    expect($locs)->toContain(url('/about'), url('/terms'));
});

it('publishes an MCP server card for the endpoint', function () {
    $card = $this->get('/.well-known/mcp/server-card.json')->assertOk()->json();

    expect($card['serverInfo']['name'])->toBe('exsabujian-blood')
        ->and($card['transport'])->toMatchArray(['type' => 'streamable-http', 'url' => url('/mcp')])
        ->and($card['capabilities'])->toHaveKey('tools')
        ->and(collect($card['tools'])->pluck('name')->all())->toContain('find_donors');
    $this->get('/.well-known/mcp.json')->assertOk()->assertJsonPath('remotes.0.url', url('/mcp'));
});

it('answers MCP initialize, tools/list and notifications without a session', function () {
    mcp('initialize', ['protocolVersion' => '2025-06-18', 'capabilities' => [], 'clientInfo' => ['name' => 't', 'version' => '1']])
        ->assertOk()
        ->assertJsonPath('result.protocolVersion', '2025-06-18')
        ->assertJsonPath('result.serverInfo.name', 'exsabujian-blood')
        ->assertHeaderMissing('Set-Cookie');

    $this->postJson('/mcp', ['jsonrpc' => '2.0', 'method' => 'notifications/initialized'])->assertStatus(202);
    expect(collect(mcp('tools/list')->json('result.tools'))->pluck('name')->all())
        ->toBe(['find_donors', 'list_open_requests', 'list_blood_banks', 'donor_eligibility']);
    mcp('nope')->assertJsonPath('error.code', -32601);
    $this->call('POST', '/mcp', [], [], [], ['CONTENT_TYPE' => 'application/json'], '{bad')->assertStatus(400);
});

it('counts donors of the exact group without revealing anyone', function () {
    $d = donor(['blood_group' => 'AB+', 'district' => 'chattogram']);
    donor(['blood_group' => 'AB-', 'district' => 'chattogram']);
    donor(['blood_group' => 'AB+', 'district' => 'dhaka']);

    $text = mcp('tools/call', ['name' => 'find_donors', 'arguments' => ['group' => 'AB+', 'district' => 'Chattogram']])
        ->assertOk()->json('result.content.0.text');

    expect($text)->toContain('1 AB+ donor is ready to give now in Chattogram district')
        ->toContain(url('/requests/new?group=AB%2B&district=chattogram'))
        ->not->toContain($d->phone)->not->toContain($d->name);

    expect(mcp('tools/call', ['name' => 'find_donors', 'arguments' => ['group' => 'AB+', 'district' => 'Atlantis']])->json('result.content.0.text'))
        ->toContain('Unknown district');
});

it('lists open requests and blood banks for agents', function () {
    BloodRequest::create(requestData(['code' => 'AB12CD', 'patient_group' => 'B-', 'hospital' => 'CMCH']));
    BloodBank::create(['name' => 'Sandhani', 'district' => 'chattogram', 'phones' => ['01700000000'], 'is_24h' => true]);

    $req = mcp('tools/call', ['name' => 'list_open_requests', 'arguments' => ['group' => 'B-']])->json('result.content.0.text');
    expect($req)->toContain('B-, 1 bag(s), CMCH, Chattogram district')->toContain(url('/r/AB12CD'))->not->toContain('01711000001');

    $banks = mcp('tools/call', ['name' => 'list_blood_banks', 'arguments' => ['district' => 'chattogram']])->json('result.content.0.text');
    expect($banks)->toContain('Sandhani')->toContain('01700000000')->toContain('open 24 hours');

    mcp('tools/call', ['name' => 'missing'])->assertJsonPath('error.code', -32602);
});
