<?php

namespace App\Services;

use App\Models\BloodBank;
use App\Models\BloodRequest;
use App\Models\DonorProfile;
use App\Support\Blood;
use App\Support\Districts;

/**
 * Read-only tools for AI agents, served by the MCP endpoint (/mcp) and, through it, by the
 * WebMCP tools in the browser. They return only what the public pages already show:
 * donor counts (never names or numbers), open requests, blood banks and the rules.
 */
final class AgentTools
{
    /** @return list<array{name: string, title: string, description: string, inputSchema: array<string, mixed>, annotations: array<string, bool>}> */
    public static function definitions(): array
    {
        $groups = ['type' => 'string', 'enum' => Blood::GROUPS, 'description' => 'Blood group, e.g. "AB+" or "O-".'];
        $district = ['type' => 'string', 'description' => 'District of Bangladesh in English or as a slug, e.g. "Chattogram", "Dhaka", "coxsbazar". Leave out for all districts.'];
        $readOnly = ['readOnlyHint' => true, 'destructiveHint' => false, 'idempotentHint' => true, 'openWorldHint' => false];

        return [
            [
                'name' => 'find_donors',
                'title' => 'Count available blood donors',
                'description' => 'How many volunteer donors of exactly this blood group are available now (rested '.Blood::gapDays().'+ days), in one district or all of Bangladesh, plus the link to send them a request. Donor names and phone numbers are never returned: a donor\'s number reaches the person asking only after that donor agrees.',
                'inputSchema' => ['type' => 'object', 'properties' => ['group' => $groups, 'district' => $district], 'required' => ['group'], 'additionalProperties' => false],
                'annotations' => $readOnly,
            ],
            [
                'name' => 'list_open_requests',
                'title' => 'Open blood requests',
                'description' => 'Patients who need blood now: blood group, bags, hospital, district, date needed and how many donors have responded, with the page for each. Optionally filtered by group and district.',
                'inputSchema' => ['type' => 'object', 'properties' => ['group' => $groups, 'district' => $district], 'additionalProperties' => false],
                'annotations' => $readOnly,
            ],
            [
                'name' => 'list_blood_banks',
                'title' => 'Blood banks and hospitals',
                'description' => 'Blood banks and hospitals with address, phone numbers and opening hours, optionally in one district or matching a name.',
                'inputSchema' => ['type' => 'object', 'properties' => ['district' => $district, 'query' => ['type' => 'string', 'description' => 'Part of the name or address.']], 'additionalProperties' => false],
                'annotations' => $readOnly,
            ],
            [
                'name' => 'donor_eligibility',
                'title' => 'Who can give blood',
                'description' => 'The basic rules for giving blood: age, weight, the gap between donations and when to wait.',
                'inputSchema' => ['type' => 'object', 'properties' => new \stdClass, 'additionalProperties' => false],
                'annotations' => $readOnly,
            ],
        ];
    }

    /**
     * Runs a tool. Returns the text for the agent, or null for an unknown tool.
     *
     * @param  array<string, mixed>  $args
     */
    public static function call(string $name, array $args): ?string
    {
        return match ($name) {
            'find_donors' => self::findDonors($args),
            'list_open_requests' => self::openRequests($args),
            'list_blood_banks' => self::banks($args),
            'donor_eligibility' => self::eligibility(),
            default => null,
        };
    }

    /** A district slug from a slug, an English or Bangla name, or a place inside it; null when none. */
    public static function district(mixed $raw): ?string
    {
        if (! is_string($raw) || trim($raw) === '') {
            return null;
        }
        $raw = trim($raw);
        $slug = strtolower(preg_replace('/[^a-z]/i', '', $raw));
        if (Districts::exists($slug)) {
            return $slug;
        }
        foreach (Districts::all() as $s => [$bn, $en]) {
            if ($raw === $bn || strcasecmp($raw, $en) === 0) {
                return $s;
            }
        }

        return Districts::fromCity($raw);
    }

    private static function badDistrict(array $args): ?string
    {
        return isset($args['district']) && $args['district'] !== '' && self::district($args['district']) === null
            ? 'Unknown district "'.$args['district'].'". Use a district of Bangladesh, e.g. Chattogram, Dhaka, Cumilla.'
            : null;
    }

    private static function findDonors(array $args): string
    {
        $group = Blood::normalizeGroup(is_string($args['group'] ?? null) ? $args['group'] : null);
        if ($group === null) {
            return 'Give a blood group: one of '.implode(', ', Blood::GROUPS).'.';
        }
        if ($err = self::badDistrict($args)) {
            return $err;
        }
        $district = self::district($args['district'] ?? null);
        $where = $district ? Districts::english($district).' district' : 'all of Bangladesh';

        $ready = DonorProfile::ready()->where('blood_group', $group)->when($district, fn ($q) => $q->where('district', $district))->count();
        $listed = DonorProfile::listed()->where('blood_group', $group)->when($district, fn ($q) => $q->where('district', $district))->count();
        $query = http_build_query(array_filter(['group' => $group, 'district' => $district]));

        return implode("\n", [
            "$ready $group ".($ready === 1 ? 'donor is' : 'donors are')." available in $where ($listed listed in total).",
            'This counts listed volunteers, not blood stock. Medical staff decide at donation whether each person can give.',
            'Only donors of exactly '.$group.' are matched; the hospital crossmatch decides anything wider.',
            'To reach them, send a request (free): '.url('/requests/new?'.$query).' Available matching donors get an SMS at once, and anyone who taps "I can donate" has their name and number sent to the requester by SMS.',
            'Donor list (names only, no numbers): '.url('/donors?'.$query),
        ]);
    }

    private static function openRequests(array $args): string
    {
        $group = Blood::normalizeGroup(is_string($args['group'] ?? null) ? $args['group'] : null);
        if ($err = self::badDistrict($args)) {
            return $err;
        }
        $district = self::district($args['district'] ?? null);

        $rows = BloodRequest::active()->whereNull('target_user_id')
            ->withCount(['responses as yes_count' => fn ($q) => $q->whereIn('status', ['can_donate', 'donated'])])
            ->when($group, fn ($q) => $q->where('patient_group', $group))
            ->when($district, fn ($q) => $q->where('district', $district))
            ->orderBy('needed_by')->latest('id')->limit(20)->get();

        if ($rows->isEmpty()) {
            return 'No open blood requests'.($group ? " for $group" : '').($district ? ' in '.Districts::english($district) : '').' right now. Board: '.url('/requests');
        }

        return $rows->map(fn (BloodRequest $r) => sprintf(
            '- %s, %d bag(s), %s, %s district, needed by %s, %d donor(s) responded: %s',
            $r->patient_group,
            $r->units,
            $r->hospital,
            Districts::english($r->district),
            $r->needed_by->toDateString(),
            (int) $r->yes_count,
            url('/r/'.$r->code),
        ))->prepend('Open blood requests ('.$rows->count().'):')->implode("\n");
    }

    private static function banks(array $args): string
    {
        if ($err = self::badDistrict($args)) {
            return $err;
        }
        $district = self::district($args['district'] ?? null);
        $q = trim(mb_substr(is_string($args['query'] ?? null) ? $args['query'] : '', 0, 60));

        $rows = BloodBank::where('active', true)
            ->when($district, fn ($w) => $w->where('district', $district))
            ->when($q !== '', fn ($w) => $w->where(fn ($x) => $x->where('name', 'like', "%$q%")->orWhere('name_bn', 'like', "%$q%")->orWhere('address', 'like', "%$q%")))
            ->orderByDesc('verified')->orderBy('district')->orderBy('name')->limit(30)->get();

        if ($rows->isEmpty()) {
            return 'No blood banks found. Full list: '.url('/banks');
        }

        return $rows->map(fn (BloodBank $b) => '- '.implode(', ', array_filter([
            $b->name,
            $b->type,
            Districts::english($b->district).' district',
            $b->address,
            $b->phones ? 'phone '.implode(' / ', $b->phones) : null,
            $b->is_24h ? 'open 24 hours' : ($b->hours ? 'hours '.$b->hours : null),
        ])))->prepend('Blood banks and hospitals ('.$rows->count().'):')->push('More: '.url('/banks'))->implode("\n");
    }

    public static function eligibility(): string
    {
        $gap = Blood::gapDays();

        return implode("\n", [
            'You can usually give blood if you are:',
            '- 18 to 60 years old',
            '- 50 kg or heavier',
            "- at least $gap days (about 4 months) past your last donation",
            '- feeling well and rested, and have eaten and had water',
            'Wait if you have:',
            '- fever, a cold or antibiotics: 1 week after recovery',
            '- a tattoo, piercing or surgery: 6 months',
            '- pregnancy or breastfeeding',
            '- recent malaria, dengue or jaundice',
            'Never give with hepatitis B or C, HIV or another blood-borne disease.',
            'The blood bank doctor makes the final decision. Details: '.url('/eligibility'),
        ]);
    }
}
