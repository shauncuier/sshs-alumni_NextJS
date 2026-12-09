<?php

namespace App\Support;

/** The 64 districts of Bangladesh by division, and a best guess of the district for free-text places. */
final class Districts
{
    /**
     * Division label => [slug => [Bangla, English]].
     *
     * @return array<string, array<string, array{0: string, 1: string}>>
     */
    public static function byDivision(): array
    {
        return [
            'ঢাকা বিভাগ / Dhaka' => [
                'dhaka' => ['ঢাকা', 'Dhaka'], 'faridpur' => ['ফরিদপুর', 'Faridpur'], 'gazipur' => ['গাজীপুর', 'Gazipur'],
                'gopalganj' => ['গোপালগঞ্জ', 'Gopalganj'], 'kishoreganj' => ['কিশোরগঞ্জ', 'Kishoreganj'],
                'madaripur' => ['মাদারীপুর', 'Madaripur'], 'manikganj' => ['মানিকগঞ্জ', 'Manikganj'],
                'munshiganj' => ['মুন্সিগঞ্জ', 'Munshiganj'], 'narayanganj' => ['নারায়ণগঞ্জ', 'Narayanganj'],
                'narsingdi' => ['নরসিংদী', 'Narsingdi'], 'rajbari' => ['রাজবাড়ী', 'Rajbari'],
                'shariatpur' => ['শরীয়তপুর', 'Shariatpur'], 'tangail' => ['টাঙ্গাইল', 'Tangail'],
            ],
            'চট্টগ্রাম বিভাগ / Chattogram' => [
                'bandarban' => ['বান্দরবান', 'Bandarban'], 'brahmanbaria' => ['ব্রাহ্মণবাড়িয়া', 'Brahmanbaria'],
                'chandpur' => ['চাঁদপুর', 'Chandpur'], 'chattogram' => ['চট্টগ্রাম', 'Chattogram'],
                'cumilla' => ['কুমিল্লা', 'Cumilla'], 'coxsbazar' => ['কক্সবাজার', "Cox's Bazar"], 'feni' => ['ফেনী', 'Feni'],
                'khagrachhari' => ['খাগড়াছড়ি', 'Khagrachhari'], 'lakshmipur' => ['লক্ষ্মীপুর', 'Lakshmipur'],
                'noakhali' => ['নোয়াখালী', 'Noakhali'], 'rangamati' => ['রাঙ্গামাটি', 'Rangamati'],
            ],
            'রাজশাহী বিভাগ / Rajshahi' => [
                'bogura' => ['বগুড়া', 'Bogura'], 'chapainawabganj' => ['চাঁপাইনবাবগঞ্জ', 'Chapainawabganj'],
                'joypurhat' => ['জয়পুরহাট', 'Joypurhat'], 'naogaon' => ['নওগাঁ', 'Naogaon'], 'natore' => ['নাটোর', 'Natore'],
                'pabna' => ['পাবনা', 'Pabna'], 'rajshahi' => ['রাজশাহী', 'Rajshahi'], 'sirajganj' => ['সিরাজগঞ্জ', 'Sirajganj'],
            ],
            'খুলনা বিভাগ / Khulna' => [
                'bagerhat' => ['বাগেরহাট', 'Bagerhat'], 'chuadanga' => ['চুয়াডাঙ্গা', 'Chuadanga'], 'jashore' => ['যশোর', 'Jashore'],
                'jhenaidah' => ['ঝিনাইদহ', 'Jhenaidah'], 'khulna' => ['খুলনা', 'Khulna'], 'kushtia' => ['কুষ্টিয়া', 'Kushtia'],
                'magura' => ['মাগুরা', 'Magura'], 'meherpur' => ['মেহেরপুর', 'Meherpur'], 'narail' => ['নড়াইল', 'Narail'],
                'satkhira' => ['সাতক্ষীরা', 'Satkhira'],
            ],
            'বরিশাল বিভাগ / Barishal' => [
                'barguna' => ['বরগুনা', 'Barguna'], 'barishal' => ['বরিশাল', 'Barishal'], 'bhola' => ['ভোলা', 'Bhola'],
                'jhalokati' => ['ঝালকাঠি', 'Jhalokati'], 'patuakhali' => ['পটুয়াখালী', 'Patuakhali'], 'pirojpur' => ['পিরোজপুর', 'Pirojpur'],
            ],
            'সিলেট বিভাগ / Sylhet' => [
                'habiganj' => ['হবিগঞ্জ', 'Habiganj'], 'moulvibazar' => ['মৌলভীবাজার', 'Moulvibazar'],
                'sunamganj' => ['সুনামগঞ্জ', 'Sunamganj'], 'sylhet' => ['সিলেট', 'Sylhet'],
            ],
            'রংপুর বিভাগ / Rangpur' => [
                'dinajpur' => ['দিনাজপুর', 'Dinajpur'], 'gaibandha' => ['গাইবান্ধা', 'Gaibandha'], 'kurigram' => ['কুড়িগ্রাম', 'Kurigram'],
                'lalmonirhat' => ['লালমনিরহাট', 'Lalmonirhat'], 'nilphamari' => ['নীলফামারী', 'Nilphamari'],
                'panchagarh' => ['পঞ্চগড়', 'Panchagarh'], 'rangpur' => ['রংপুর', 'Rangpur'], 'thakurgaon' => ['ঠাকুরগাঁও', 'Thakurgaon'],
            ],
            'ময়মনসিংহ বিভাগ / Mymensingh' => [
                'jamalpur' => ['জামালপুর', 'Jamalpur'], 'mymensingh' => ['ময়মনসিংহ', 'Mymensingh'],
                'netrokona' => ['নেত্রকোণা', 'Netrokona'], 'sherpur' => ['শেরপুর', 'Sherpur'],
            ],
        ];

    }

    /** @return array<string, array{0: string, 1: string}> */
    public static function all(): array
    {
        static $flat;
        if ($flat === null) {
            $flat = [];
            foreach (self::byDivision() as $items) {
                $flat += $items;
            }
        }

        return $flat;
    }

    public static function exists(?string $slug): bool
    {
        return $slug !== null && isset(self::all()[$slug]);
    }

    /** "চট্টগ্রাম (Chattogram)" */
    public static function name(?string $slug): string
    {
        $d = $slug ? (self::all()[$slug] ?? null) : null;

        return $d ? $d[0].' ('.$d[1].')' : (string) $slug;
    }

    public static function english(?string $slug): string
    {
        return $slug ? (self::all()[$slug][1] ?? $slug) : '';
    }

    public static function bangla(?string $slug): string
    {
        return $slug ? (self::all()[$slug][0] ?? $slug) : '';
    }

    /** Division label of a district ("চট্টগ্রাম বিভাগ / Chattogram"). */
    public static function division(?string $slug): ?string
    {
        foreach (self::byDivision() as $division => $items) {
            if ($slug !== null && isset($items[$slug])) {
                return $division;
            }
        }

        return null;
    }

    /** @return list<string> Districts in the same division. */
    public static function sameDivision(string $slug): array
    {
        $division = self::division($slug);

        return $division ? array_keys(self::byDivision()[$division]) : [];
    }

    /** For the frontend: [{division, districts: [{slug, bn, en}]}]. */
    public static function forSelect(): array
    {
        $out = [];
        foreach (self::byDivision() as $division => $items) {
            $out[] = [
                'division' => $division,
                'districts' => array_map(fn ($slug, $names) => ['slug' => $slug, 'bn' => $names[0], 'en' => $names[1]], array_keys($items), $items),
            ];
        }

        return $out;
    }

    /** Best guess of the district for a free-text city ("Sitakunda", "Chittagong", "Mirpur, Dhaka"). */
    public static function fromCity(?string $city): ?string
    {
        $t = mb_strtolower(trim((string) $city));
        if ($t === '') {
            return null;
        }
        $aliases = [
            'chattogram' => ['chittagong', 'ctg', 'chatgaon', 'sitakunda', 'sitakundu', 'সীতাকুণ্ড', 'sonaichhari', 'sonaichari', 'kumira', 'bhatiari', 'barabkunda', 'baraiyadhala', 'mirsharai', 'mirsarai', 'hathazari', 'patiya', 'sandwip', 'boalkhali', 'anwara', 'banshkhali', 'chandanaish', 'fatikchhari', 'lohagara', 'rangunia', 'raozan', 'satkania', 'karnaphuli', 'agrabad', 'halishahar', 'pahartali', 'patenga', 'bayezid', 'chawkbazar', 'kotwali', 'double mooring', 'panchlaish', 'khulshi', 'bakalia', 'bandar', 'ঢাকা ট্রাংক'],
            'dhaka' => ['dacca', 'savar', 'uttara', 'mirpur', 'gulshan', 'banani', 'dhanmondi', 'mohammadpur', 'motijheel', 'keraniganj', 'badda', 'bashundhara', 'tejgaon', 'farmgate', 'jatrabari', 'demra', 'dohar', 'nawabganj', 'dhamrai', 'khilgaon', 'rampura', 'shyamoli', 'malibagh', 'lalbagh', 'wari'],
            'cumilla' => ['comilla'],
            'barishal' => ['barisal'],
            'jashore' => ['jessore'],
            'bogura' => ['bogra'],
            'chapainawabganj' => ['chapai', 'nawabganj sadar'],
            'coxsbazar' => ['cox', 'coxs bazar', 'teknaf', 'ukhia'],
            'gazipur' => ['tongi', 'joydebpur', 'kaliakair', 'sreepur'],
            'narayanganj' => ['narayangonj', 'fatullah', 'siddhirganj', 'rupganj', 'sonargaon'],
            'brahmanbaria' => ['b.baria', 'bbaria'],
            'jhalokati' => ['jhalakathi', 'jhalokathi'],
            'netrokona' => ['netrakona'],
            'moulvibazar' => ['moulvi bazar', 'maulvibazar', 'sreemangal', 'srimangal'],
            'lakshmipur' => ['laxmipur'],
            'khagrachhari' => ['khagrachari'],
            'rangamati' => ['rangamati hill'],
            'mymensingh' => ['mymenshingh'],
        ];
        // Specific places first, so "Mirsharai, Chattogram" and "Savar, Dhaka" both land right.
        foreach ($aliases as $slug => $words) {
            foreach ($words as $w) {
                if (str_contains($t, $w)) {
                    return $slug;
                }
            }
        }
        foreach (self::all() as $slug => [$bn, $en]) {
            if (str_contains($t, mb_strtolower($en)) || str_contains($t, $bn) || str_contains($t, $slug)) {
                return $slug;
            }
        }

        return null;
    }
}
