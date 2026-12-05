<?php
declare(strict_types=1);

/*
 * One donor list from two sources:
 *  - "d" donors who signed up on this site (table donors, this app's database);
 *  - "m" alumni members of www.exsabujian.org with a blood group and a phone in their profile,
 *    read-only from the TiDB standby copy of the live database (never the live database itself),
 *    cached for a few minutes. Their choices here (pause, last donation, leave) live in
 *    member_prefs in this app's database; no member database is ever written to.
 *
 * Every donor is an array:
 *   key, kind, name, name_bn, batch, group, district (slug or null), area, phone, email,
 *   last_donated (Y-m-d or null), available, confirmed, opted_out, token_version, member_id, id
 */

/**
 * Member database settings: the members_db array, or a STANDBY_DATABASE_URL
 * ("mysql://user:pass@host:4000/sshs_standby", as TiDB Cloud shows it) in the private config.
 */
function members_db_config(): ?array
{
    $cfg = config();
    if (!empty($cfg['members_db'])) {
        return $cfg['members_db'];
    }
    $url = trim((string) ($cfg['STANDBY_DATABASE_URL'] ?? ''));
    $u = $url !== '' ? parse_url($url) : false;
    if (!$u || !isset($u['host'], $u['user'], $u['pass'])) {
        return null;
    }
    return [
        'host' => $u['host'],
        'port' => (int) ($u['port'] ?? 4000),
        'name' => ltrim((string) ($u['path'] ?? ''), '/') ?: 'sshs_standby',
        'user' => urldecode($u['user']),
        'pass' => urldecode($u['pass']),
        'tls' => str_contains($u['host'], 'tidbcloud.com') || str_contains((string) ($u['query'] ?? ''), 'ssl'),
        'cache_minutes' => 10,
    ];
}

/** The member database (TiDB standby copy), or null when it is not configured or down. */
function members_db(): ?PDO
{
    static $pdo = false;
    if ($pdo !== false) {
        return $pdo;
    }
    $c = members_db_config();
    if (!$c || ($c['pass'] ?? '') === '' || str_starts_with((string) $c['pass'], 'PASTE')) {
        return $pdo = null;
    }
    $options = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_TIMEOUT => 8];
    if (!empty($c['tls'])) {
        // TiDB Cloud requires TLS: verify against the system CA bundle.
        $ca = null;
        foreach ([openssl_get_cert_locations()['default_cert_file'] ?? '', '/etc/pki/tls/certs/ca-bundle.crt', '/etc/ssl/certs/ca-certificates.crt', '/etc/ssl/cert.pem'] as $f) {
            if ($f !== '' && is_readable($f)) {
                $ca = $f;
                break;
            }
        }
        if ($ca) {
            $options[PDO::MYSQL_ATTR_SSL_CA] = $ca;
        }
        $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
    }
    try {
        $pdo = new PDO(
            sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['host'], $c['port'] ?? 4000, $c['name']),
            $c['user'],
            $c['pass'],
            $options
        );
    } catch (Throwable $e) {
        error_log('blood: member database unavailable: ' . $e->getMessage());
        $pdo = null;
    }
    return $pdo;
}

/** Folder next to the private config, for the member cache. */
function private_dir(): string
{
    return dirname(config_path());
}

/**
 * Raw member rows, cached for members_db.cache_minutes (default 10) in the private folder,
 * so most pages never wait on the standby. A stale cache is used while the standby is down.
 */
function member_rows(): array
{
    $file = private_dir() . '/members-cache.json';
    $ttl = 60 * (int) (members_db_config()['cache_minutes'] ?? 10);
    $cached = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
    if (is_array($cached) && time() - (int) ($cached['at'] ?? 0) < $ttl) {
        return $cached['rows'];
    }
    $mdb = members_db();
    if ($mdb) {
        try {
            $rows = $mdb->query(
                "SELECT p.id, p.fullName, p.fullNameBn, p.sscBatch, p.bloodGroup, p.locationCity, p.phone, u.email
                 FROM AlumniProfile p JOIN `User` u ON u.id = p.userId
                 WHERE p.verificationStatus = 'VERIFIED' AND u.disabledAt IS NULL
                   AND p.bloodGroup IS NOT NULL AND p.bloodGroup <> '' AND p.phone IS NOT NULL AND p.phone <> ''
                   AND (p.locationCountry IS NULL OR p.locationCountry = '' OR p.locationCountry LIKE 'Bangla%' OR p.locationCountry = 'BD')"
            )->fetchAll();
            $tmp = $file . '.' . getmypid();
            if (file_put_contents($tmp, json_encode(['at' => time(), 'rows' => $rows], JSON_UNESCAPED_UNICODE)) !== false) {
                @chmod($tmp, 0600);
                rename($tmp, $file);
            }
            return $rows;
        } catch (Throwable $e) {
            error_log('blood: reading members failed: ' . $e->getMessage());
        }
    }
    return is_array($cached) ? $cached['rows'] : [];
}

/** Best guess of the district for a member's free-text city ("Sitakunda", "Chittagong", "Mirpur, Dhaka"). */
function city_to_district(string $city): ?string
{
    $t = mb_strtolower(trim($city));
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
    foreach (district_list() as $slug => [$bn, $en]) {
        if (str_contains($t, mb_strtolower($en)) || str_contains($t, $bn) || str_contains($t, $slug)) {
            return $slug;
        }
    }
    return null;
}

/** Alumni members who are donors: verified, not disabled, blood group + phone, living in Bangladesh. */
function member_donors(): array
{
    static $rows;
    if ($rows !== null) {
        return $rows;
    }
    $rows = [];
    $list = member_rows();
    if (!$list) {
        return $rows;
    }

    $prefs = [];
    foreach (db()->query('SELECT * FROM member_prefs')->fetchAll() as $p) {
        $prefs[$p['member_id']] = $p;
    }

    foreach ($list as $m) {
        $group = strtoupper(trim((string) $m['bloodGroup']));
        $phone = normalize_phone((string) $m['phone']);
        if (!in_array($group, BLOOD_GROUPS, true) || $phone === null) {
            continue;
        }
        $p = $prefs[$m['id']] ?? null;
        $rows[] = [
            'key' => 'm' . $m['id'],
            'kind' => 'm',
            'id' => $m['id'],
            'member_id' => $m['id'],
            'name' => (string) $m['fullName'],
            'name_bn' => (string) ($m['fullNameBn'] ?? ''),
            'batch' => (int) $m['sscBatch'],
            'group' => $group,
            'district' => city_to_district((string) $m['locationCity']),
            'area' => (string) $m['locationCity'],
            'phone' => $phone,
            'email' => (string) $m['email'],
            'last_donated' => $p['last_donated'] ?? null,
            'available' => $p ? (bool) $p['available'] : true,
            'confirmed' => true,
            'opted_out' => $p ? (bool) $p['opted_out'] : false,
            'token_version' => $p ? (int) $p['token_version'] : 1,
        ];
    }
    return $rows;
}

/** A row of the donors table as a donor array. */
function self_donor(array $r): array
{
    return [
        'key' => 'd' . $r['id'],
        'kind' => 'd',
        'id' => (int) $r['id'],
        'member_id' => null,
        'name' => (string) $r['name'],
        'name_bn' => '',
        'batch' => (int) $r['batch'],
        'group' => (string) $r['blood_group'],
        'district' => (string) $r['district'],
        'area' => (string) $r['area'],
        'phone' => (string) $r['phone'],
        'email' => (string) $r['email'],
        'last_donated' => $r['last_donated'],
        'available' => (bool) $r['available'],
        'confirmed' => $r['verified_at'] !== null,
        'opted_out' => false,
        'token_version' => (int) $r['token_version'],
    ];
}

/** Every donor, sign-ups first; a member who also signed up (same phone) is listed once. */
function all_donors(): array
{
    static $all;
    if ($all !== null) {
        return $all;
    }
    $all = [];
    $phones = [];
    foreach (db()->query('SELECT * FROM donors')->fetchAll() as $r) {
        $d = self_donor($r);
        $all[] = $d;
        $phones[$d['phone']] = true;
    }
    foreach (member_donors() as $d) {
        if (!isset($phones[$d['phone']])) {
            $all[] = $d;
        }
    }
    return $all;
}

/** Confirmed, available, not opted out and rested since the last donation. */
function donor_ready(array $d): bool
{
    return $d['confirmed'] && $d['available'] && !$d['opted_out'] && is_eligible($d['last_donated']);
}

/** Ready donors a patient of $patientGroup can receive from, optionally in one district; same group first. */
function matching_donors(string $patientGroup, ?string $district): array
{
    $groups = compatible_donor_groups($patientGroup);
    $out = array_values(array_filter(all_donors(), fn ($d) =>
        donor_ready($d) && in_array($d['group'], $groups, true) && ($district === null || $d['district'] === $district)));
    usort($out, fn ($a, $b) => [(int) ($b['group'] === $patientGroup), $a['batch']] <=> [(int) ($a['group'] === $patientGroup), $b['batch']]);
    return $out;
}

function find_donor(string $key): ?array
{
    foreach (all_donors() as $d) {
        if ($d['key'] === $key) {
            return $d;
        }
    }
    return null;
}

/** Secret link token: "<key>.<hmac>". Bumping token_version revokes old links. */
function donor_token(array $d): string
{
    return $d['key'] . '.' . substr(hash_hmac('sha256', $d['key'] . ':' . $d['token_version'], config()['secret']), 0, 40);
}

function donor_by_token(string $token): ?array
{
    if (!preg_match('/^([dm][0-9a-f-]{1,36})\.([0-9a-f]{40})$/', $token, $m)) {
        return null;
    }
    $d = find_donor($m[1]);
    return $d && hash_equals(donor_token($d), $token) ? $d : null;
}

function manage_url(array $d): string
{
    return base_url() . '/manage.php?t=' . donor_token($d);
}

/** Saves a member's choices here (never in the main site). */
function save_member_pref(string $memberId, array $fields): void
{
    $cols = ['available', 'last_donated', 'opted_out'];
    $set = array_intersect_key($fields, array_flip($cols));
    $insertCols = array_merge(['member_id'], array_keys($set));
    $sql = 'INSERT INTO member_prefs (' . implode(', ', $insertCols) . ') VALUES (' . implode(', ', array_fill(0, count($insertCols), '?')) . ')';
    if ($set) {
        $sql .= ' ON DUPLICATE KEY UPDATE ' . implode(', ', array_map(fn ($c) => "$c = VALUES($c)", array_keys($set)));
    } else {
        $sql .= ' ON DUPLICATE KEY UPDATE member_id = member_id';
    }
    db()->prepare($sql)->execute(array_merge([$memberId], array_values($set)));
}

/** Short display name: Bangla name when the member gave one, else the English name. */
function donor_display_name(array $d): string
{
    return $d['name_bn'] !== '' ? $d['name_bn'] . ' (' . $d['name'] . ')' : $d['name'];
}

/** Where the donor lives, for the list: area plus district when both are known and differ. */
function donor_place(array $d): string
{
    $district = $d['district'] ? district_list()[$d['district']][0] : '';
    $area = trim($d['area']);
    if ($district === '' || $area === '' || str_contains(mb_strtolower($area), mb_strtolower(district_list()[$d['district']][1]))) {
        return $area !== '' ? $area : $district;
    }
    return $area . ', ' . $district;
}

/** Email footer: how to pause, mark a donation or leave the list. */
function donor_mail_footer_for(array $d): string
{
    $why = $d['kind'] === 'm'
        ? "আপনি প্রাক্তন সবুজিয়ান পরিষদের সদস্য এবং প্রোফাইলে রক্তের গ্রুপ দেওয়া আছে, তাই রক্তদাতা তালিকায় আছেন।\nYou are on the donor list because your alumni profile has a blood group.\n\n"
        : '';
    return "\n\n---\n" . $why
        . "বিরতি নিতে, শেষ রক্তদান লিখতে বা তালিকা থেকে বের হতে:\n"
        . "To pause, record a donation or leave the list:\n"
        . manage_url($d) . "\n\n"
        . "প্রাক্তন সবুজিয়ান পরিষদ · https://blood.exsabujian.org";
}
