<?php

namespace App\Http\Controllers;

use App\Models\BloodBank;
use App\Models\Camp;
use Illuminate\Http\Response;

/** /sitemap.xml: the public pages search engines should know about. */
class SitemapController extends Controller
{
    public function __invoke(): Response
    {
        $urls = [
            ['/', 'daily', '1.0'],
            ['/requests/new', 'monthly', '0.9'],
            ['/donors', 'daily', '0.8'],
            ['/requests', 'hourly', '0.8'],
            ['/join', 'monthly', '0.7'],
            ['/eligibility', 'yearly', '0.6'],
            ['/camps', 'weekly', '0.6'],
            ['/leaderboard', 'weekly', '0.4'],
        ];
        if (BloodBank::where('active', true)->exists()) {
            $urls[] = ['/banks', 'monthly', '0.6'];
        }
        foreach (Camp::where('published', true)->where('starts_at', '>=', now()->subDays(30))->get(['id']) as $camp) {
            $urls[] = ['/camps/'.$camp->id, 'weekly', '0.5'];
        }

        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
        foreach ($urls as [$path, $freq, $priority]) {
            $xml .= '  <url><loc>'.e(url($path)).'</loc><changefreq>'.$freq.'</changefreq><priority>'.$priority.'</priority></url>'."\n";
        }
        $xml .= '</urlset>'."\n";

        return response($xml, 200, ['Content-Type' => 'application/xml; charset=utf-8', 'Cache-Control' => 'public, max-age=3600']);
    }
}
