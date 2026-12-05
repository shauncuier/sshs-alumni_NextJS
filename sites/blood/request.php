<?php
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';

$v = ['blood_group' => '', 'units' => '1', 'hospital' => '', 'district' => DEFAULT_DISTRICT, 'needed_by' => today()->format('Y-m-d'), 'contact_name' => '', 'contact_phone' => '', 'note' => ''];
$errors = [];
$maxDate = today()->modify('+60 days');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_post();
    $v['blood_group'] = post_str('blood_group', 3);
    $v['units'] = ascii_digits(post_str('units', 2));
    $v['hospital'] = post_str('hospital', 150);
    $v['district'] = post_str('district', 30);
    $v['needed_by'] = post_str('needed_by', 10);
    $v['contact_name'] = post_str('contact_name', 100);
    $v['contact_phone'] = post_str('contact_phone', 20);
    $v['note'] = post_str('note', 500);

    if (!in_array($v['blood_group'], BLOOD_GROUPS, true)) {
        $errors[] = 'রোগীর রক্তের গ্রুপ বেছে নিন / Choose the patient\'s blood group.';
    }
    if (!preg_match('/^\d{1,2}$/', $v['units']) || (int) $v['units'] < 1 || (int) $v['units'] > 10) {
        $errors[] = 'কত ব্যাগ লাগবে লিখুন (১–১০) / Bags needed, 1 to 10.';
    }
    if (mb_strlen($v['hospital']) < 3) {
        $errors[] = 'হাসপাতালের নাম ও ঠিকানা লিখুন / Enter the hospital.';
    }
    if (!isset(district_list()[$v['district']])) {
        $errors[] = 'জেলা বেছে নিন / Choose the district.';
    }
    $needed = DateTimeImmutable::createFromFormat('!Y-m-d', $v['needed_by']);
    if (!$needed || $needed < today() || $needed > $maxDate) {
        $errors[] = 'কবে লাগবে তার তারিখ ঠিক নেই / Needed-by date must be today or within 60 days.';
    }
    if (mb_strlen($v['contact_name']) < 2) {
        $errors[] = 'যোগাযোগের জন্য নাম লিখুন / Enter a contact name.';
    }
    $phone = normalize_phone($v['contact_phone']);
    if ($phone === null) {
        $errors[] = 'সঠিক মোবাইল নম্বর লিখুন, দাতারা এই নম্বরে ফোন করবেন / Enter a Bangladesh mobile number donors can call.';
    }
    if (empty($_POST['consent'])) {
        $errors[] = 'সম্মতির ঘরে টিক দিন / Tick the consent box.';
    }

    if (!$errors) {
        $ipHash = client_ip_hash();
        if (!rate_ok('req:' . $ipHash, 3, 86400)) {
            $errors[] = 'আজ এই সংযোগ থেকে ৩টি অনুরোধ পাঠানো হয়েছে। জরুরি হলে info@exsabujian.org-এ লিখুন। / Three requests from this connection today already; email us if urgent.';
        } elseif (!rate_ok('req:all', 20, 3600)) {
            $errors[] = 'এই মুহূর্তে অনেক অনুরোধ আসছে, কিছুক্ষণ পরে চেষ্টা করুন বা info@exsabujian.org-এ লিখুন। / Too many requests right now; try again shortly or email us.';
        }
    }

    if (!$errors) {
        $pdo = db();
        $pdo->prepare(
            'INSERT INTO blood_requests (blood_group, units, hospital, district, needed_by, contact_name, contact_phone, note, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([$v['blood_group'], (int) $v['units'], $v['hospital'], $v['district'], $needed->format('Y-m-d'), $v['contact_name'], $phone, $v['note'], $ipHash]);
        $requestId = (int) $pdo->lastInsertId();

        // Matching donors: confirmed, available, same district, compatible group, 120 days since last donation.
        $groups = compatible_donor_groups($v['blood_group']);
        $in = implode(',', array_fill(0, count($groups), '?'));
        $stmt = $pdo->prepare(
            "SELECT id, name, email, phone, blood_group, token_version FROM donors
             WHERE verified_at IS NOT NULL AND available = 1 AND district = ? AND blood_group IN ($in)
               AND (last_donated IS NULL OR last_donated <= CURDATE() - INTERVAL " . DONATION_GAP_DAYS . " DAY)
             ORDER BY (blood_group = ?) DESC, RAND()
             LIMIT " . MAX_NOTIFY
        );
        $stmt->execute(array_merge([$v['district']], $groups, [$v['blood_group']]));
        $donors = $stmt->fetchAll();

        $district = district_name($v['district']);
        $group = group_label($v['blood_group']);
        $neededText = $needed->format('j M Y');
        $details = "রক্তের গ্রুপ / Blood group: {$group}\n"
            . "ব্যাগ / Bags: {$v['units']}\n"
            . "হাসপাতাল / Hospital: {$v['hospital']}\n"
            . "জেলা / District: {$district}\n"
            . "কবে লাগবে / Needed by: {$neededText}\n"
            . "যোগাযোগ / Contact: {$v['contact_name']}, {$phone}\n"
            . ($v['note'] !== '' ? "বিস্তারিত / Note: {$v['note']}\n" : '');

        // SMS first (fastest): one short text to the first matching donors, within the per-request and daily caps.
        $smsCfg = config()['sms'] ?? [];
        $texted = 0;
        $smsTo = array_slice(array_column($donors, 'phone'), 0, (int) ($smsCfg['per_request'] ?? 20));
        if ($smsTo && rate_ok('sms:day', (int) ($smsCfg['daily_cap'] ?? 200), 86400, count($smsTo))) {
            $texted = send_sms($smsTo, request_sms_text(
                $v['blood_group'], (int) $v['units'], $v['hospital'], district_list()[$v['district']][1], $needed, $v['contact_name'], $phone
            ));
        }

        $mailer = new Mailer();
        $sent = 0;
        foreach ($donors as $d) {
            $body = "প্রিয় {$d['name']},\n\n"
                . "{$district} জেলায় {$group} রক্ত দরকার। আপনি দিতে পারলে নিচের নম্বরে সরাসরি ফোন করুন।\n"
                . "Blood ({$group}) is needed in {$district}. If you can give, call the number below directly.\n\n"
                . $details . "\n"
                . "দিতে না পারলে কিছু করতে হবে না। রক্ত দিলে নিচের লিংকের পাতায় \"আজ রক্ত দিয়েছি\" চাপুন, তাহলে " . DONATION_GAP_DAYS . " দিন অনুরোধ আসবে না।\n"
                . "If you can't, no reply is needed. If you donate, press \"I donated today\" on your page below to pause requests for " . DONATION_GAP_DAYS . " days."
                . donor_mail_footer(manage_url($d));
            if ($mailer->send($d['email'], "জরুরি: {$group} রক্ত দরকার, {$district} / Blood needed", $body)) {
                $sent++;
            }
        }

        $admin = config()['mail']['admin_to'] ?? '';
        if ($admin !== '') {
            $mailer->send(
                $admin,
                "রক্তের অনুরোধ #{$requestId}: {$group}, {$district} (ইমেইল {$sent}, এসএমএস {$texted})",
                "নতুন রক্তের অনুরোধ / New blood request #{$requestId}\n\n" . $details
                . "\nইমেইল / Donors emailed: {$sent}\nএসএমএস / Donors texted: {$texted}\nমানানসই দাতা / Matching donors: " . count($donors) . "\n\n"
                . base_url() . '/admin.php'
            );
        }
        $mailer->close();

        $pdo->prepare('UPDATE blood_requests SET notified = ?, texted = ? WHERE id = ?')->execute([$sent, $texted, $requestId]);

        $reached = max($sent, $texted);
        $how = $texted && $sent ? 'এসএমএস ও ইমেইল' : ($texted ? 'এসএমএস' : 'ইমেইল');
        $howEn = $texted && $sent ? 'SMS and email' : ($texted ? 'SMS' : 'email');
        if ($reached > 0) {
            flash('<p><b>অনুরোধ পাঠানো হয়েছে।</b> <span class="lat">' . $reached . '</span> জন মানানসই দাতাকে ' . $how . ' পাঠানো হয়েছে। যিনি দিতে পারবেন তিনি <span class="lat">' . e($phone) . '</span> নম্বরে ফোন করবেন। পরিষদও একটি কপি পেয়েছে।</p>'
                . '<p lang="en">Request sent to ' . $reached . ' matching donors by ' . $howEn . '. Those who can give will call ' . e($phone) . '. The association has a copy too.</p>');
        } else {
            flash('<p><b>অনুরোধ পরিষদের কাছে পাঠানো হয়েছে।</b> এই মুহূর্তে ' . e($district) . ' জেলায় মানানসই কোনো দাতা প্রস্তুত নেই। পরিষদ যোগাযোগের চেষ্টা করবে; পাশাপাশি স্থানীয় ব্লাড ব্যাংকেও খোঁজ নিন।</p>'
                . '<p lang="en">No matching donor is available in this district right now, so the request went to the association, which will try to help. Please also contact local blood banks.</p>');
        }
        redirect('request.php?done=1');
    }
}

layout_head('রক্তের অনুরোধ', 'রক্ত দরকার? প্রাক্তন সবুজিয়ান রক্তদাতাদের কাছে অনুরোধ পাঠান। Request blood from alumni donors.');
?>
<main class="page">
  <section class="card" aria-labelledby="h">
    <h1 id="h">রক্তের অনুরোধ</h1>
    <p class="sub" lang="en">Request blood</p>
    <p>ফর্ম জমা দিলেই ওই জেলার মানানসই, প্রস্তুত দাতারা এসএমএস ও ইমেইল পাবেন। দাতারা আপনার দেওয়া নম্বরে সরাসরি ফোন করবেন।</p>
    <p class="sub" lang="en">Matching, ready donors in the district get an SMS and email right away and call the number you give.</p>
    <?= form_errors($errors) ?>

    <form class="stack" method="post" action="request.php" novalidate>
      <?= csrf_field() ?><?= honeypot_field() ?>
      <div class="row2">
        <label class="field">রোগীর রক্তের গ্রুপ <small lang="en">Patient's blood group</small>
          <select name="blood_group" required><?= group_options($v['blood_group']) ?></select>
        </label>
        <label class="field">কত ব্যাগ <small lang="en">Bags needed</small>
          <input type="number" name="units" value="<?= e($v['units']) ?>" min="1" max="10" inputmode="numeric" required>
        </label>
      </div>
      <label class="field">হাসপাতাল ও ঠিকানা <small lang="en">Hospital and address</small>
        <input type="text" name="hospital" value="<?= e($v['hospital']) ?>" maxlength="150" placeholder="চট্টগ্রাম মেডিকেল কলেজ হাসপাতাল, ওয়ার্ড ১৩" required>
      </label>
      <div class="row2">
        <label class="field">জেলা <small lang="en">District of the hospital</small>
          <select name="district" required><?= district_options($v['district']) ?></select>
        </label>
        <label class="field">কবে লাগবে <small lang="en">Needed by</small>
          <input type="date" name="needed_by" value="<?= e($v['needed_by']) ?>" min="<?= today()->format('Y-m-d') ?>" max="<?= $maxDate->format('Y-m-d') ?>" required>
        </label>
      </div>
      <div class="row2">
        <label class="field">যোগাযোগের নাম <small lang="en">Contact name</small>
          <input type="text" name="contact_name" value="<?= e($v['contact_name']) ?>" maxlength="100" autocomplete="name" required>
        </label>
        <label class="field">মোবাইল নম্বর <small>দাতারা এই নম্বরে ফোন করবেন · <span lang="en">donors call this</span></small>
          <input type="tel" name="contact_phone" value="<?= e($v['contact_phone']) ?>" maxlength="20" autocomplete="tel" inputmode="tel" placeholder="01712345678" required>
        </label>
      </div>
      <label class="field">আরও কিছু <small>ঐচ্ছিক: রোগের ধরন, কোন সময়ে লাগবে · <span lang="en">Optional note</span></small>
        <textarea name="note" maxlength="500"><?= e($v['note']) ?></textarea>
      </label>
      <label class="check"><input type="checkbox" name="consent" value="1"<?= !empty($_POST['consent']) ? ' checked' : '' ?>>
        <span>এই অনুরোধ সত্য। আমার নাম ও নম্বর মানানসই দাতাদের এসএমএস ও ইমেইলে পাঠাতে সম্মতি দিচ্ছি। <span class="hint" lang="en">This request is genuine; share my name and number with matching donors by SMS and email.</span></span>
      </label>
      <div><button class="btn btn-blood" type="submit">অনুরোধ পাঠান<small lang="en">Send request</small></button></div>
    </form>
  </section>
</main>
<?php layout_foot();
