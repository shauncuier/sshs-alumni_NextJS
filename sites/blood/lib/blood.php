<?php
declare(strict_types=1);

/** Blood groups in display order. */
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

/** Days a donor waits between whole-blood donations. */
const DONATION_GAP_DAYS = 120;

/** Most donors one request emails. */
const MAX_NOTIFY = 40;

/** District the forms start on: the school is in Sitakunda, Chattogram. */
const DEFAULT_DISTRICT = 'chattogram';

/**
 * Donor groups a patient of each group can receive red cells from,
 * the patient's own group first.
 */
function compatible_donor_groups(string $patient): array
{
    $map = [
        'O-'  => ['O-'],
        'O+'  => ['O+', 'O-'],
        'A-'  => ['A-', 'O-'],
        'A+'  => ['A+', 'A-', 'O+', 'O-'],
        'B-'  => ['B-', 'O-'],
        'B+'  => ['B+', 'B-', 'O+', 'O-'],
        'AB-' => ['AB-', 'A-', 'B-', 'O-'],
        'AB+' => ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-'],
    ];
    return $map[$patient] ?? [];
}

/** "A+" -> "A<span>+</span>" style display with a real minus sign. */
function group_label(string $group): string
{
    return str_replace('-', '−', $group);
}

/** The 64 districts of Bangladesh: slug => [Bangla, English], grouped by division. */
function districts(): array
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

/** Flat slug => [Bangla, English]. */
function district_list(): array
{
    static $flat;
    if ($flat === null) {
        $flat = [];
        foreach (districts() as $items) {
            $flat += $items;
        }
    }
    return $flat;
}

function district_name(string $slug): string
{
    $d = district_list()[$slug] ?? null;
    return $d ? $d[0] . ' (' . $d[1] . ')' : $slug;
}

/** <option>s for a district <select>, grouped by division. */
function district_options(string $selected): string
{
    $html = '';
    foreach (districts() as $division => $items) {
        $html .= '<optgroup label="' . e($division) . '">';
        foreach ($items as $slug => [$bn, $en]) {
            $sel = $slug === $selected ? ' selected' : '';
            $html .= '<option value="' . e($slug) . '"' . $sel . '>' . e($bn . ' / ' . $en) . '</option>';
        }
        $html .= '</optgroup>';
    }
    return $html;
}

/** <option>s for a blood group <select>. */
function group_options(string $selected): string
{
    $html = '<option value="">বেছে নিন / Choose</option>';
    foreach (BLOOD_GROUPS as $g) {
        $sel = $g === $selected ? ' selected' : '';
        $html .= '<option value="' . e($g) . '"' . $sel . '>' . e(group_label($g)) . '</option>';
    }
    return $html;
}

/**
 * Blood group as eight tap targets (radio buttons styled as chips): one tap, no dropdown.
 */
function group_chips(string $name, string $selected, string $legend, string $legendEn): string
{
    $html = '<fieldset class="chips"><legend>' . e($legend) . ' <small lang="en">' . e($legendEn) . '</small></legend><div class="chip-row">';
    foreach (BLOOD_GROUPS as $g) {
        $html .= '<label><input type="radio" name="' . e($name) . '" value="' . e($g) . '"' . ($g === $selected ? ' checked' : '') . ' required>'
            . '<span class="lat">' . e(group_label($g)) . '</span></label>';
    }
    return $html . '</div></fieldset>';
}

/** Bangla digits to ASCII. */
function ascii_digits(string $s): string
{
    return strtr($s, ['০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4', '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9']);
}

/** Bangladesh mobile number as 01XXXXXXXXX, or null when it is not one. */
function normalize_phone(string $raw): ?string
{
    $p = preg_replace('/[\s\-().]/', '', ascii_digits(trim($raw)));
    if (!preg_match('/^(?:\+?88)?(01[3-9]\d{8})$/', (string) $p, $m)) {
        return null;
    }
    return $m[1];
}

/** True when a donor who last gave blood on $lastDonated (Y-m-d or null) may give again today. */
function is_eligible(?string $lastDonated): bool
{
    if ($lastDonated === null || $lastDonated === '') {
        return true;
    }
    $last = DateTimeImmutable::createFromFormat('!Y-m-d', $lastDonated);
    if (!$last) {
        return true;
    }
    return $last->modify('+' . DONATION_GAP_DAYS . ' days') <= today();
}

/** Date a donor may give again, or null when they may already. */
function next_eligible_date(?string $lastDonated): ?DateTimeImmutable
{
    if (is_eligible($lastDonated)) {
        return null;
    }
    return DateTimeImmutable::createFromFormat('!Y-m-d', (string) $lastDonated)->modify('+' . DONATION_GAP_DAYS . ' days');
}
