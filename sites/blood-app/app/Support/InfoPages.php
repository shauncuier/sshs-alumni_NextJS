<?php

namespace App\Support;

/**
 * About, contact and terms: one source for the pages people read and the Markdown that
 * AI agents get, so both always say the same thing. Each text is [Bangla, English].
 *
 * @phpstan-type Item array{0: string, 1: string, href?: string}
 * @phpstan-type Section array{h: array{0: string, 1: string}, items: list<Item>}
 * @phpstan-type Page array{key: string, title: array{0: string, 1: string}, intro: array{0: string, 1: string}, sections: list<Section>, updated?: string}
 */
final class InfoPages
{
    public const ORG_BN = 'প্রাক্তন সবুজিয়ান পরিষদ';

    public const ORG_EN = 'Praktan Sabujian Parishad';

    public const MAIN_SITE = 'https://www.exsabujian.org';

    public const EMAIL = 'info@exsabujian.org';

    /** The association's public numbers (the same ones the main site lists). */
    public const PHONES = ['+880 1818-521472', '+880 1818-869523', '+880 1835-927634'];

    public const ADDRESS = ['হাফিজ জুট মিলস, দক্ষিণ সোনাইছড়ি, সীতাকুণ্ড, চট্টগ্রাম, বাংলাদেশ', 'Hafiz Jute Mills, South Sonaichhari, Sitakunda, Chattogram, Bangladesh'];

    /** The association's own profiles elsewhere, for "sameAs" in structured data. */
    public const PROFILES = [
        'https://www.exsabujian.org',
        'https://www.facebook.com/groups/sshsalumniassociation',
        'https://www.youtube.com/@PraktanSabujianParishad',
    ];

    /** @return Page */
    public static function about(): array
    {
        $gap = Blood::gapDays();

        return [
            'key' => 'about',
            'title' => ['আমাদের কথা', 'About us'],
            'intro' => [
                'ExSabujian Blood হলো '.self::ORG_BN.'-এর বিনামূল্যের রক্তদাতা সেবা। জরুরি রক্ত দরকার এমন রোগীর পরিবারকে সক্রিয়, স্বেচ্ছাসেবী রক্তদাতার সাথে দ্রুত মিলিয়ে দেয়।',
                'ExSabujian Blood is the free blood donor service of '.self::ORG_EN.'. It connects patients\' families who need blood urgently with available volunteer donors.',
            ],
            'sections' => [
                [
                    'h' => ['কারা চালায়', 'Who runs it'],
                    'items' => [
                        [
                            self::ORG_BN.' হলো সবুজ শিক্ষায়তন সরকারি উচ্চ বিদ্যালয় (সীতাকুণ্ড, চট্টগ্রাম)-এর প্রাক্তন শিক্ষার্থীদের সংগঠন, প্রতিষ্ঠিত ২০১৫ সালে।',
                            self::ORG_EN.' is the alumni association of Sabuj Shikshayatan Government High School in Sitakunda, Chattogram, founded in 2015.',
                        ],
                        [
                            'সেবাটি চালান সংগঠনের স্বেচ্ছাসেবীরা। রক্তদাতাদের বড় অংশ সংগঠনের সদস্য; অন্য যে কেউও রক্তদাতা হিসেবে যোগ দিতে পারেন।',
                            'Volunteers of the association run the service. Most donors are members; anyone else can join as a donor too.',
                        ],
                        ['সংগঠনের মূল ওয়েবসাইট', 'The association\'s main website', 'href' => self::MAIN_SITE],
                    ],
                ],
                [
                    'h' => ['কীভাবে কাজ করে', 'How it works'],
                    'items' => [
                        ['রক্ত দরকার হলে রোগীর গ্রুপ, হাসপাতাল, জেলা ও তারিখ দিয়ে অনুরোধ পাঠান।', 'Send a request with the patient\'s blood group, hospital, district and date.'],
                        ['একই গ্রুপের, ওই জেলার এবং এখন রক্ত দিতে পারবেন এমন দাতারা সাথে সাথে এসএমএস পান।', 'Available donors of the same group in that district get an SMS at once.'],
                        ['কোনো দাতা "আমি দিতে পারব" চাপলে তার নাম ও ফোন নম্বর আপনাকে এসএমএসে পাঠানো হয়।', 'When a donor taps "I can donate", you get their name and phone number by SMS.'],
                        ["একজন দাতা আবার রক্ত দিতে পারেন আগের রক্তদানের $gap দিন পর।", "A donor can give again $gap days after their last donation."],
                    ],
                ],
                [
                    'h' => ['আমাদের প্রতিশ্রুতি', 'Our promise'],
                    'items' => [
                        ['রোগীর পরিবারের জন্য সেবাটি সম্পূর্ণ বিনামূল্যে। রক্তের বিনিময়ে কখনো টাকা দেবেন না বা নেবেন না।', 'The service is completely free for patients\' families. Never pay or take money for blood.'],
                        ['রক্তদাতার ফোন নম্বর কখনো সাইটে প্রকাশ হয় না। দাতা নিজে রাজি হলে শুধু সেই অনুরোধকারী নম্বরটি পান।', 'Donors\' phone numbers are never shown on the site. Only the person who asked gets a number, and only after that donor agrees.'],
                    ],
                ],
            ],
        ];
    }

    /** @return Page */
    public static function contact(): array
    {
        $phones = array_map(
            fn (string $p) => [$p, $p, 'href' => 'tel:'.preg_replace('/[^\d+]/', '', $p)],
            self::PHONES,
        );

        return [
            'key' => 'contact',
            'title' => ['যোগাযোগ', 'Contact'],
            'intro' => [
                'জরুরি রক্ত দরকার হলে ফোন করার আগে অনুরোধ পাঠান: মিলে যাওয়া দাতারা সরাসরি এসএমএস পান, তাতেই সবচেয়ে দ্রুত সাড়া মেলে।',
                'If you need blood urgently, send a request first: matching donors get an SMS directly, which is the fastest way to reach them.',
            ],
            'sections' => [
                [
                    'h' => ['রক্তের অনুরোধ', 'Request blood'],
                    'items' => [['রক্তের অনুরোধ পাঠান', 'Send a blood request', 'href' => '/requests/new']],
                ],
                [
                    'h' => ['ইমেইল', 'Email'],
                    'items' => [[self::EMAIL, self::EMAIL, 'href' => 'mailto:'.self::EMAIL]],
                ],
                [
                    'h' => ['ফোন', 'Phone'],
                    'items' => $phones,
                ],
                [
                    'h' => ['ঠিকানা', 'Address'],
                    'items' => [self::ADDRESS],
                ],
                [
                    'h' => ['অনলাইনে', 'Online'],
                    'items' => [
                        ['সংগঠনের ওয়েবসাইট', 'Association website', 'href' => self::MAIN_SITE],
                        ['ফেসবুক গ্রুপ', 'Facebook group', 'href' => self::PROFILES[1]],
                        ['ইউটিউব চ্যানেল', 'YouTube channel', 'href' => self::PROFILES[2]],
                    ],
                ],
            ],
        ];
    }

    /** @return Page */
    public static function terms(): array
    {
        return [
            'key' => 'terms',
            'title' => ['শর্তাবলি ও গোপনীয়তা', 'Terms and privacy'],
            'intro' => [
                'এই সাইট ব্যবহার করলে আপনি নিচের শর্তগুলো মেনে নিচ্ছেন। আমরা কী তথ্য রাখি আর কীভাবে ব্যবহার করি, তাও এখানে লেখা আছে।',
                'By using this site you agree to these terms. They also explain what information we keep and how we use it.',
            ],
            'updated' => '14 Dec 2026',
            'sections' => [
                [
                    'h' => ['সেবাটি কী', 'What this service is'],
                    'items' => [
                        ['এটি রক্তপ্রার্থী আর স্বেচ্ছাসেবী রক্তদাতাদের মধ্যে যোগাযোগের মাধ্যম। এটি ব্লাড ব্যাংক, হাসপাতাল বা চিকিৎসা সেবা নয়।', 'It connects people who need blood with volunteer donors. It is not a blood bank, hospital or medical service.'],
                        ['প্রতিটি অনুরোধে দাতা পাওয়া যাবেই, এমন নিশ্চয়তা নেই। রক্তদাতা কখন সাড়া দেবেন তা তার নিজের সিদ্ধান্ত।', 'We cannot promise a donor for every request. Each donor decides for themselves whether to respond.'],
                        ['দাতা রক্ত দিতে পারবেন কি না এবং রক্ত রোগীর সাথে মিলবে কি না, তা ঠিক করেন হাসপাতাল বা ব্লাড ব্যাংক।', 'The hospital or blood bank decides whether a donor may give and whether the blood matches the patient.'],
                    ],
                ],
                [
                    'h' => ['আপনার দায়িত্ব', 'Your responsibilities'],
                    'items' => [
                        ['সঠিক তথ্য দিন এবং শুধু সত্যিকারের প্রয়োজনে অনুরোধ পাঠান।', 'Give correct information and send requests only for a real need.'],
                        ['রক্ত কেনাবেচা করবেন না। রক্তের বিনিময়ে টাকা চাওয়া বা দেওয়া নিষেধ।', 'Do not buy or sell blood. Asking for or offering money for blood is not allowed.'],
                        ['দাতার নম্বর শুধু সেই অনুরোধের কাজে ব্যবহার করুন, অন্য কাউকে দেবেন না, বিরক্ত করবেন না।', 'Use a donor\'s number only for that request. Do not share it or bother the donor.'],
                        ['নিয়ম ভাঙলে আমরা অনুরোধ বন্ধ বা অ্যাকাউন্ট সরিয়ে দিতে পারি।', 'We may close requests or remove accounts that break these rules.'],
                    ],
                ],
                [
                    'h' => ['আমরা কী তথ্য রাখি', 'What we keep'],
                    'items' => [
                        ['রক্তদাতা: নাম, ফোন নম্বর, ইমেইল (দিলে), রক্তের গ্রুপ, জেলা ও এলাকা, রক্তদানের তারিখ।', 'Donors: name, phone number, email (if given), blood group, district and area, donation dates.'],
                        ['অনুরোধ: রোগীর গ্রুপ, হাসপাতাল, তারিখ, যোগাযোগের নাম ও নম্বর, কোন দাতা সাড়া দিয়েছেন।', 'Requests: patient\'s group, hospital, date, contact name and number, and which donors responded.'],
                        ['পাঠানো এসএমএস ও সাইন ইনের রেকর্ড, যাতে অপব্যবহার ঠেকানো যায়।', 'A record of SMS sent and sign-ins, to prevent misuse.'],
                    ],
                ],
                [
                    'h' => ['তথ্য কীভাবে ব্যবহার করি', 'How we use it'],
                    'items' => [
                        ['শুধু রক্তের অনুরোধ মেলাতে, এসএমএস বা ইমেইল পাঠাতে আর সাইন ইনের কোড পাঠাতে।', 'Only to match blood requests, send SMS or email, and send sign-in codes.'],
                        ['আমরা কারো তথ্য বিক্রি করি না, বিজ্ঞাপনে ব্যবহার করি না।', 'We never sell anyone\'s information or use it for advertising.'],
                        ['দাতার নম্বর সাইটে প্রকাশ হয় না; দাতা রাজি হলে শুধু সেই অনুরোধকারী পান। সেবা চালাতে সংগঠনের দায়িত্বপ্রাপ্ত স্বেচ্ছাসেবীরা তথ্য দেখতে পারেন।', 'Donor numbers are never published; only the person who asked gets one, after the donor agrees. Volunteers who run the service can see the information to do so.'],
                        ['সাইন ইন ধরে রাখতে আমরা কুকি ব্যবহার করি। বিজ্ঞাপনের কুকি নেই।', 'We use cookies to keep you signed in. There are no advertising cookies.'],
                        ['কোন পাতা কতজন দেখেন তা বুঝতে Google Analytics (Google Tag Manager দিয়ে) কুকি রাখে। এসএমএসের গোপন লিংক আর পরিচালনার পাতা Google-এ পাঠানো হয় না।', 'Google Analytics (through Google Tag Manager) sets cookies so we can see which pages people use. Secret SMS links and staff pages are never sent to Google.'],
                    ],
                ],
                [
                    'h' => ['আপনার নিয়ন্ত্রণ', 'Your choices'],
                    'items' => [
                        ['"আমি" পাতা থেকে যেকোনো সময় নিজেকে বিরতিতে রাখতে বা তালিকা থেকে সরাতে পারেন।', 'From your "Me" page you can pause yourself or leave the donor list at any time.'],
                        ['আপনার তথ্য মুছে ফেলতে চাইলে '.self::EMAIL.'-এ লিখুন।', 'To have your information deleted, write to '.self::EMAIL.'.', 'href' => 'mailto:'.self::EMAIL],
                    ],
                ],
            ],
        ];
    }

    /** @return Page|null */
    public static function find(string $key): ?array
    {
        return match ($key) {
            'about' => self::about(),
            'contact' => self::contact(),
            'terms' => self::terms(),
            default => null,
        };
    }

    /** A page as Markdown: Bangla first, English beneath, links absolute. */
    public static function markdown(array $page): string
    {
        $abs = fn (string $href) => str_starts_with($href, '/') ? url($href) : $href;
        $out = ['# '.$page['title'][0].' / '.$page['title'][1], '', $page['intro'][0], '', $page['intro'][1], ''];
        foreach ($page['sections'] as $s) {
            $out[] = '## '.$s['h'][0].' / '.$s['h'][1];
            $out[] = '';
            foreach ($s['items'] as $item) {
                $line = $item[0] === $item[1] ? $item[0] : $item[0].' / '.$item[1];
                if (isset($item['href'])) {
                    $href = $abs($item['href']);
                    $line = str_starts_with($href, 'mailto:') || str_starts_with($href, 'tel:')
                        ? "$line (<$href>)"
                        : "[$line]($href)";
                }
                $out[] = '- '.$line;
            }
            $out[] = '';
        }
        if (isset($page['updated'])) {
            $out[] = '_Last updated: '.$page['updated'].'_';
            $out[] = '';
        }

        return implode("\n", $out);
    }
}
