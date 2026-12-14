<?php

namespace App\Support;

use App\Models\BloodRequest;
use App\Models\DonorProfile;
use App\Services\AgentTools;

/**
 * The site in Markdown for AI agents: /llms.txt, and any public page asked for with
 * "Accept: text/markdown". Only public facts; never a donor's name or number.
 */
final class AgentMarkdown
{
    private const ROUTES = ['home', 'about', 'contact', 'terms', 'eligibility', 'requests', 'banks'];

    public static function hasMarkdown(?string $name): bool
    {
        return in_array($name, self::ROUTES, true);
    }

    /** Route name => what an agent gets for it. Pages not listed stay HTML only. */
    public static function forRoute(?string $name): ?string
    {
        return match ($name) {
            'home' => self::site(),
            'about', 'contact', 'terms' => InfoPages::markdown(InfoPages::find($name)),
            'eligibility' => "# কে রক্ত দিতে পারেন / Who can give blood\n\n".AgentTools::eligibility()."\n",
            'requests' => "# এখন রক্ত দরকার / Open blood requests\n\n".AgentTools::call('list_open_requests', [])."\n",
            'banks' => "# ব্লাড ব্যাংক ও হাসপাতাল / Blood banks and hospitals\n\n".AgentTools::call('list_blood_banks', [])."\n",
            default => null,
        };
    }

    public static function site(): string
    {
        $ready = DonorProfile::ready()->selectRaw('blood_group, COUNT(*) AS n')->groupBy('blood_group')->pluck('n', 'blood_group');
        $byGroup = collect(Blood::GROUPS)->map(fn ($g) => "$g: ".(int) ($ready[$g] ?? 0))->implode(', ');
        $pages = [
            ['/requests/new', 'Request blood', 'Send a request; available donors of the same group in the district get an SMS at once. Free.'],
            ['/donors', 'Find donors', 'Search donors by blood group, district, name or batch. Numbers are never shown.'],
            ['/requests', 'Open requests', 'Patients who need blood now.'],
            ['/banks', 'Blood banks', 'Blood banks and hospitals by district, with phone numbers.'],
            ['/join', 'Become a donor', 'Join the donor list with a phone number.'],
            ['/eligibility', 'Who can give blood', 'Age, weight, the gap between donations and when to wait.'],
            ['/camps', 'Donation camps', 'Upcoming blood donation camps.'],
            ['/about', 'About us', 'Who runs the service and how it works.'],
            ['/contact', 'Contact', 'Email, phone and address of the association.'],
            ['/terms', 'Terms and privacy', 'Rules of use and what information is kept.'],
        ];

        return implode("\n", [
            '# ExSabujian Blood (রক্তদান · '.InfoPages::ORG_BN.')',
            '',
            '> Free blood donor service of '.InfoPages::ORG_EN.', the alumni association of Sabuj Shikshayatan Government High School, Sitakunda, Chattogram, Bangladesh. It connects patients who need blood urgently with available volunteer donors by SMS. Bangla first, English beneath.',
            '',
            '## How it works',
            '',
            '- Send a request with the patient\'s blood group, hospital, district and date at '.url('/requests/new').'.',
            '- Available donors of exactly the same blood group in that district get an SMS at once.',
            '- A donor who taps "I can donate" has their name and phone number sent to the requester by SMS.',
            '- Donors rest '.Blood::gapDays().' days between donations. The service is free; never pay for blood.',
            '- Donor phone numbers are never published.',
            '',
            '## Right now',
            '',
            '- Available donors by group (listed donors, not blood stock): '.$byGroup,
            '- Open requests: '.BloodRequest::active()->count(),
            '',
            '## Main pages',
            '',
            ...array_map(fn ($p) => '- ['.$p[1].']('.url($p[0]).'): '.$p[2], $pages),
            '',
            '## For AI agents',
            '',
            '- MCP server (streamable HTTP, read-only, no sign-in): '.url('/mcp').' (tools: find_donors, list_open_requests, list_blood_banks, donor_eligibility)',
            '- MCP server card: '.url('/.well-known/mcp/server-card.json'),
            '- In the browser, the same tools are registered with WebMCP (navigator.modelContext).',
            '- Any page above can be fetched as Markdown with the header "Accept: text/markdown".',
            '',
            '## Contact',
            '',
            '- Email: '.InfoPages::EMAIL,
            ...array_map(fn ($p) => '- Phone: '.$p, InfoPages::PHONES),
            '- Address: '.InfoPages::ADDRESS[1],
            '- Association website: '.InfoPages::MAIN_SITE,
            '- Sitemap: '.url('/sitemap.xml'),
            '',
        ]);
    }
}
