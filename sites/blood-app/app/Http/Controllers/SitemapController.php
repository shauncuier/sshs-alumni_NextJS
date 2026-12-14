<?php

namespace App\Http\Controllers;

use App\Models\BloodBank;
use App\Models\BloodRequest;
use App\Models\Camp;
use App\Models\Donation;
use App\Models\DonorProfile;
use Carbon\CarbonImmutable;
use Illuminate\Http\Response;

/** /sitemap.xml: the public pages search engines should know about. */
class SitemapController extends Controller
{
    /** When the text of the fixed pages last changed. Bump it with their content. */
    private const PAGES_UPDATED = '2026-12-14';

    public function __invoke(): Response
    {
        $latest = fn (string $model, string $col = 'updated_at') => $model::max($col);
        $requests = $latest(BloodRequest::class);
        $donors = $latest(DonorProfile::class);
        $pages = self::PAGES_UPDATED;
        $newest = fn (...$dates) => collect($dates)->filter()->map(fn ($d) => (string) $d)->max() ?? $pages;

        $urls = [
            ['/', 'daily', '1.0', $newest($requests, $donors, $pages)],
            ['/requests/new', 'monthly', '0.9', $pages],
            ['/donors', 'daily', '0.8', $newest($donors, $pages)],
            ['/requests', 'hourly', '0.8', $newest($requests, $pages)],
            ['/join', 'monthly', '0.7', $pages],
            ['/eligibility', 'yearly', '0.6', $pages],
            ['/camps', 'weekly', '0.6', $newest($latest(Camp::class), $pages)],
            ['/leaderboard', 'weekly', '0.4', $newest($latest(Donation::class, 'created_at'), $pages)],
            ['/about', 'yearly', '0.4', $pages],
            ['/contact', 'yearly', '0.4', $pages],
            ['/terms', 'yearly', '0.3', $pages],
        ];
        if (BloodBank::where('active', true)->exists()) {
            $urls[] = ['/banks', 'monthly', '0.6', $newest($latest(BloodBank::class), $pages)];
        }
        foreach (Camp::where('published', true)->where('starts_at', '>=', now()->subDays(30))->get(['id', 'updated_at']) as $camp) {
            $urls[] = ['/camps/'.$camp->id, 'weekly', '0.5', (string) $camp->updated_at];
        }

        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
        foreach ($urls as [$path, $freq, $priority, $mod]) {
            $xml .= '  <url><loc>'.e(url($path)).'</loc><lastmod>'.CarbonImmutable::parse($mod, 'Asia/Dhaka')->toAtomString().'</lastmod><changefreq>'.$freq.'</changefreq><priority>'.$priority.'</priority></url>'."\n";
        }
        $xml .= '</urlset>'."\n";

        return response($xml, 200, ['Content-Type' => 'application/xml; charset=utf-8', 'Cache-Control' => 'public, max-age=3600']);
    }
}
