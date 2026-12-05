<?php
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';

/*
 * A blood request goes either to every ready, compatible donor in the hospital's district,
 * or (from the donor list, ?to=<key>) to one chosen donor only. Donor phones never reach the page:
 * the seeker's number goes to the donor by SMS and email, and the donor calls.
 */

$toKey = (string) ($_GET['to'] ?? $_POST['to'] ?? '');
$target = null;
$targetGone = false;
if ($toKey !== '') {
    $target = find_donor($toKey);
    if (!$target || !donor_ready($target)) {
        $target = null;
        $targetGone = true;
    }
}

// Prefill from the donor list (?group=A%2B&district=dhaka) so the seeker doesn't choose twice.
$getGroup = in_array($_GET['group'] ?? '', BLOOD_GROUPS, true) ? $_GET['group'] : '';
$getDistrict = isset(district_list()[$_GET['district'] ?? '']) ? $_GET['district'] : '';
$v = ['blood_group' => $getGroup, 'units' => '1', 'hospital' => '', 'district' => $getDistrict ?: ($target['district'] ?? DEFAULT_DISTRICT),
    'needed_by' => today()->format('Y-m-d'), 'contact_name' => '', 'contact_phone' => '', 'note' => ''];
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

    if ($targetGone) {
        $errors[] = 'এই দাতা এখন অনুরোধ নিচ্ছেন না। নিচের ফর্মটি জেলার সব মানানসই দাতার কাছে যাবে। / This donor is not taking requests now; the form below goes to every matching donor instead.';
    }
    if (!in_array($v['blood_group'], BLOOD_GROUPS, true)) {
        $errors[] = 'রোগীর রক্তের গ্রুপ বেছে নিন / Choose the patient\'s blood group.';
    } elseif ($target && !in_array($target['group'], compatible_donor_groups($v['blood_group']), true)) {
        $errors[] = 'এই দাতার গ্রুপ (' . $target['group'] . ') রোগীর গ্রুপের (' . $v['blood_group'] . ') সঙ্গে মেলে না। / This donor\'s group cannot give to the patient\'s group.';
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
        } elseif ($target && !rate_ok('to:' . $target['key'], 2, 86400)) {
            $errors[] = 'এই দাতা আজ ইতিমধ্যে দুটি অনুরোধ পেয়েছেন। অন্য দাতা বেছে নিন বা সবার কাছে পাঠান। / This donor already got two requests today; choose another or send to all.';
        }
    }

    if (!$errors) {
        $pdo = db();
        $pdo->prepare(
            'INSERT INTO blood_requests (blood_group, units, hospital, district, needed_by, contact_name, contact_phone, note, target, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([$v['blood_group'], (int) $v['units'], $v['hospital'], $v['district'], $needed->format('Y-m-d'), $v['contact_name'], $phone, $v['note'], $target['key'] ?? null, $ipHash]);
        $requestId = (int) $pdo->lastInsertId();

        // One chosen donor, or every ready compatible donor in the district (same group first).
        $donors = $target ? [$target] : array_slice(matching_donors($v['blood_group'], $v['district']), 0, MAX_NOTIFY);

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
            if ($d['email'] === '') {
                continue;
            }
            $intro = $target
                ? "{$v['contact_name']} রক্তদাতা তালিকা থেকে আপনাকে বেছে নিয়ে সরাসরি এই অনুরোধ পাঠিয়েছেন। {$district} জেলায় {$group} রক্ত দরকার। দিতে পারলে নিচের নম্বরে ফোন করুন।\n"
                    . "{$v['contact_name']} chose you from the donor list and sent this request to you only. Blood ({$group}) is needed in {$district}. If you can give, call the number below.\n\n"
                : "{$district} জেলায় {$group} রক্ত দরকার। আপনি দিতে পারলে নিচের নম্বরে সরাসরি ফোন করুন।\n"
                    . "Blood ({$group}) is needed in {$district}. If you can give, call the number below directly.\n\n";
            $body = "প্রিয় {$d['name']},\n\n" . $intro . $details . "\n"
                . "দিতে না পারলে কিছু করতে হবে না" . ($target ? ", তবে পারলে ফোন করে জানিয়ে দিন" : '') . "। রক্ত দিলে নিচের লিংকের পাতায় \"আজ রক্ত দিয়েছি\" চাপুন, তাহলে " . DONATION_GAP_DAYS . " দিন অনুরোধ আসবে না।\n"
                . "If you can't, no reply is needed" . ($target ? ', though a quick call helps them look elsewhere' : '') . ". If you donate, press \"I donated today\" on your page below to pause requests for " . DONATION_GAP_DAYS . " days."
                . donor_mail_footer_for($d);
            if ($mailer->send($d['email'], "জরুরি: {$group} রক্ত দরকার, {$district} / Blood needed", $body)) {
                $sent++;
            }
        }

        $admin = config()['mail']['admin_to'] ?? '';
        if ($admin !== '') {
            $who = $target ? "\nএকজন দাতাকে / To one donor: {$target['name']} ({$target['key']}, {$target['batch']}, {$target['group']})" : '';
            $mailer->send(
                $admin,
                "রক্তের অনুরোধ #{$requestId}: {$group}, {$district} (ইমেইল {$sent}, এসএমএস {$texted})",
                "নতুন রক্তের অনুরোধ / New blood request #{$requestId}\n\n" . $details . $who
                . "\nইমেইল / Donors emailed: {$sent}\nএসএমএস / Donors texted: {$texted}\nমানানসই দাতা / Matching donors: " . count($donors) . "\n\n"
                . base_url() . '/admin.php?tab=requests'
            );
        }
        $mailer->close();

        $pdo->prepare('UPDATE blood_requests SET notified = ?, texted = ? WHERE id = ?')->execute([$sent, $texted, $requestId]);

        $reached = max($sent, $texted);
        $how = $texted && $sent ? 'এসএমএস ও ইমেইল' : ($texted ? 'এসএমএস' : 'ইমেইল');
        $howEn = $texted && $sent ? 'SMS and email' : ($texted ? 'SMS' : 'email');
        if ($target && $reached > 0) {
            flash('<p><b>অনুরোধ পাঠানো হয়েছে।</b> ' . e(donor_display_name($target)) . ' ' . $how . ' পেয়েছেন। দিতে পারলে তিনি <span class="lat">' . e($phone) . '</span> নম্বরে ফোন করবেন। পরিষদও একটি কপি পেয়েছে।</p>'
                . '<p lang="en">Sent to ' . e($target['name']) . ' by ' . $howEn . '. If they can give, they will call ' . e($phone) . '. The association has a copy too.</p>'
                . '<p><a href="donors.php?group=' . urlencode($v['blood_group']) . '&amp;district=' . urlencode($v['district']) . '">আরও দাতা দেখুন / See more donors</a></p>');
        } elseif ($reached > 0) {
            flash('<p><b>অনুরোধ পাঠানো হয়েছে।</b> <span class="lat">' . $reached . '</span> জন মানানসই দাতাকে ' . $how . ' পাঠানো হয়েছে। যিনি দিতে পারবেন তিনি <span class="lat">' . e($phone) . '</span> নম্বরে ফোন করবেন। পরিষদও একটি কপি পেয়েছে।</p>'
                . '<p lang="en">Request sent to ' . $reached . ' matching donors by ' . $howEn . '. Those who can give will call ' . e($phone) . '. The association has a copy too.</p>');
        } else {
            flash('<p><b>অনুরোধ পরিষদের কাছে পাঠানো হয়েছে।</b> এই মুহূর্তে ' . e($district) . ' জেলায় মানানসই কোনো দাতা প্রস্তুত নেই। পরিষদ যোগাযোগের চেষ্টা করবে; পাশাপাশি স্থানীয় ব্লাড ব্যাংকেও খোঁজ নিন।</p>'
                . '<p lang="en">No matching donor is available in this district right now, so the request went to the association, which will try to help. Please also contact local blood banks.</p>');
        }
        redirect('request.php?done=1');
    }
}

layout_head('রক্তের অনুরোধ', 'রক্ত দরকার? প্রাক্তন সবুজিয়ান রক্তদাতাদের কাছে অনুরোধ পাঠান। Request blood from alumni donors.', 'request');
if (!empty($_GET['done']) && $_SERVER['REQUEST_METHOD'] !== 'POST'): ?>
<main class="page">
  <section class="card done" aria-labelledby="h">
    <h1 id="h">পাঠানো হয়েছে</h1>
    <p class="sub" lang="en">Sent</p>
    <p>ফোন কাছে রাখুন, দাতা যেকোনো সময় ফোন করতে পারেন। অনেকক্ষণ কেউ ফোন না করলে তালিকা থেকে আরেকজনকে অনুরোধ পাঠান।</p>
    <p class="sub" lang="en">Keep your phone close: a donor may call any time. If nobody calls for a while, ask another donor from the list.</p>
    <div class="actions">
      <a class="btn btn-blood" href="donors.php">আরেকজন দাতা খুঁজুন<small lang="en">Find another donor</small></a>
      <a class="btn btn-ghost" href="./">হোম<small lang="en">Home</small></a>
    </div>
  </section>
</main>
<?php layout_foot(); exit; endif; ?>
<main class="page">
  <section class="card" aria-labelledby="h">
    <h1 id="h">রক্তের অনুরোধ</h1>
    <p class="sub" lang="en">Request blood</p>
    <?php if ($target): ?>
      <div class="to-donor">
        <span class="badge" aria-hidden="true"><?= e($target['group']) ?></span>
        <div>
          <p><b>শুধু এই দাতার কাছে যাবে:</b> <?= e(donor_display_name($target)) ?></p>
          <p class="hint">ব্যাচ <span class="lat"><?= (int) $target['batch'] ?></span> · <?= e(donor_place($target)) ?> · <span lang="en">Goes to this donor only, by SMS and email.</span></p>
          <p class="hint"><a href="request.php">বরং জেলার সব মানানসই দাতার কাছে পাঠান / Send to all matching donors instead</a></p>
        </div>
      </div>
    <?php else: ?>
      <p>জেলার সব মানানসই দাতা এসএমএস পাবেন এবং আপনাকে ফোন করবেন। একজনকে চাইলে <a href="donors.php">তালিকা থেকে বেছে নিন</a>।</p>
      <p class="sub" lang="en">Every matching donor in the district gets an SMS and calls you. To ask one person, <a href="donors.php">pick from the list</a>.</p>
    <?php endif; ?>
    <?php if ($targetGone && $_SERVER['REQUEST_METHOD'] !== 'POST'): ?>
      <p class="alert alert-info">এই দাতা এখন অনুরোধ নিচ্ছেন না। ফর্মটি জেলার সব মানানসই দাতার কাছে যাবে। <span lang="en">This donor is not taking requests now; the form goes to every matching donor instead.</span></p>
    <?php endif; ?>
    <?= form_errors($errors) ?>

    <form class="stack" method="post" action="request.php" novalidate>
      <?= csrf_field() ?><?= honeypot_field() ?>
      <?php if ($target): ?><input type="hidden" name="to" value="<?= e($target['key']) ?>"><?php endif; ?>
      <?= group_chips('blood_group', $v['blood_group'], 'রোগীর রক্তের গ্রুপ', "Patient's blood group") ?>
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
      <label class="field field-short">কত ব্যাগ <small lang="en">Bags needed</small>
        <input type="number" name="units" value="<?= e($v['units']) ?>" min="1" max="10" inputmode="numeric" required>
      </label>
      <details class="more"<?= $v['note'] !== '' ? ' open' : '' ?>>
        <summary>আরও কিছু জানাতে চান? <span class="hint" lang="en">Add a note (optional)</span></summary>
        <label class="field">বিস্তারিত <small>রোগের ধরন, কোন সময়ে লাগবে · <span lang="en">Note</span></small>
          <textarea name="note" maxlength="500"><?= e($v['note']) ?></textarea>
        </label>
      </details>
      <label class="check"><input type="checkbox" name="consent" value="1"<?= !empty($_POST['consent']) ? ' checked' : '' ?>>
        <span>এই অনুরোধ সত্য। আমার নাম ও নম্বর <?= $target ? 'এই দাতাকে' : 'মানানসই দাতাদের' ?> এসএমএস ও ইমেইলে পাঠাতে সম্মতি দিচ্ছি। <span class="hint" lang="en">This request is genuine; share my name and number with <?= $target ? 'this donor' : 'matching donors' ?> by SMS and email.</span></span>
      </label>
      <div><button class="btn btn-blood" type="submit">অনুরোধ পাঠান<small lang="en">Send request</small></button></div>
    </form>
  </section>
</main>
<?php layout_foot();
