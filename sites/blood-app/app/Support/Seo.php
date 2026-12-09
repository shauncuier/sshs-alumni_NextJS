<?php

namespace App\Support;

/**
 * What crawlers and link previews read. Pages render in the browser (no SSR on shared
 * hosting), so the server-written title, description and share tags carry the SEO.
 */
final class Seo
{
    private const SITE = 'ExSabujian Blood';

    /** route name => [title, description] */
    private const PAGES = [
        'home' => [
            'জরুরি রক্ত খুঁজুন, রক্ত দিন',
            'জরুরি রক্ত দরকার? রোগীর গ্রুপ আর জেলা দিন, মিলে যাওয়া প্রস্তুত রক্তদাতারা সাথে সাথে এসএমএস পাবেন। প্রাক্তন সবুজিয়ান পরিষদের বিনামূল্যে সেবা। Find blood donors fast in Bangladesh, free.',
        ],
        'donors' => [
            'রক্তদাতা খুঁজুন',
            'গ্রুপ, জেলা, নাম বা ব্যাচ দিয়ে প্রস্তুত রক্তদাতা খুঁজুন এবং সরাসরি অনুরোধ পাঠান। দাতার নম্বর গোপন থাকে। Search blood donors by group and district.',
        ],
        'requests' => [
            'এখন রক্ত দরকার',
            'যেসব রোগীর এখন রক্ত দরকার: গ্রুপ, হাসপাতাল, জেলা ও তারিখ। দিতে পারলে সাড়া দিন। Open blood requests near you.',
        ],
        'requests.create' => [
            'রক্তের অনুরোধ পাঠান',
            'রোগীর গ্রুপ, হাসপাতাল ও তারিখ দিন; মিলে যাওয়া রক্তদাতারা সাথে সাথে এসএমএস পাবেন। বিনামূল্যে। Request blood in a minute, free.',
        ],
        'banks' => [
            'ব্লাড ব্যাংক ও হাসপাতাল',
            'জেলাভিত্তিক ব্লাড ব্যাংক ও হাসপাতালের ঠিকানা আর ফোন নম্বর। Blood banks and hospitals by district.',
        ],
        'camps' => [
            'রক্তদান ক্যাম্প',
            'আসন্ন রক্তদান ক্যাম্প: তারিখ, স্থান, নিবন্ধন। Upcoming blood donation camps.',
        ],
        'camps.show' => [
            'রক্তদান ক্যাম্প',
            'রক্তদান ক্যাম্পের তারিখ, স্থান ও নিবন্ধন। Blood donation camp details and registration.',
        ],
        'leaderboard' => [
            'শীর্ষ রক্তদাতা',
            'এ বছরের ও সর্বকালের শীর্ষ রক্তদাতারা। Top blood donors this year and all time.',
        ],
        'eligibility' => [
            'কে রক্ত দিতে পারেন',
            'রক্তদানের যোগ্যতা: বয়স, ওজন, শেষ রক্তদানের পর কত দিন, কখন রক্ত দেবেন না। Who can donate blood: age, weight, gap and deferrals.',
        ],
        'join' => [
            'রক্তদাতা হোন',
            'এক মিনিটে রক্তদাতা হিসেবে যোগ দিন। নম্বর কখনো প্রকাশ হয় না, প্রতিটি অনুরোধে আপনি নিজে সিদ্ধান্ত নেন। Become a blood donor.',
        ],
    ];

    /** Private or one-off pages: never in search results. */
    private const NOINDEX = ['me', 'me.', 'admin.', 'login', 'login.', 'legacy.', 'requests.show', 'logout'];

    /** @return array{title: string, description: string, canonical: string, robots: string, image: string} */
    public static function forRoute(?string $name): array
    {
        [$title, $description] = self::PAGES[$name ?? ''] ?? [null, self::PAGES['home'][1]];
        $noindex = $name === null || collect(self::NOINDEX)->contains(fn ($p) => $name === $p || (str_ends_with($p, '.') && str_starts_with($name, $p)));

        return [
            'title' => $title ? $title.' · '.self::SITE : self::SITE,
            'description' => $description,
            'canonical' => url()->current(),
            'robots' => $noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large',
            'image' => url('/og-image.png'),
        ];
    }

    /** Structured data for the home page: who runs it, the site, and the FAQ. */
    public static function homeJsonLd(): string
    {
        $org = [
            '@type' => 'NGO',
            '@id' => 'https://www.exsabujian.org/#org',
            'name' => 'Praktan Sabujian Parishad',
            'alternateName' => ['প্রাক্তন সবুজিয়ান পরিষদ', 'ExSabujian'],
            'url' => 'https://www.exsabujian.org',
            'logo' => url('/favicon.svg'),
            'email' => 'info@exsabujian.org',
            'areaServed' => 'BD',
        ];
        $site = [
            '@type' => 'WebSite',
            '@id' => url('/').'#site',
            'name' => self::SITE,
            'alternateName' => 'রক্তদান · প্রাক্তন সবুজিয়ান পরিষদ',
            'url' => url('/'),
            'inLanguage' => ['bn', 'en'],
            'publisher' => ['@id' => $org['@id']],
        ];
        $faq = [
            '@type' => 'FAQPage',
            'mainEntity' => array_map(fn ($f) => [
                '@type' => 'Question',
                'name' => $f['q'],
                'acceptedAnswer' => ['@type' => 'Answer', 'text' => $f['a']],
            ], HomeContent::faq()),
        ];

        return json_encode(['@context' => 'https://schema.org', '@graph' => [$org, $site, $faq]], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG);
    }
}
