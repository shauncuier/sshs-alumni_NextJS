<?php
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';

$v = ['name' => '', 'batch' => '', 'blood_group' => '', 'district' => DEFAULT_DISTRICT, 'area' => '', 'phone' => '', 'email' => '', 'last_donated' => ''];
$errors = [];
$thisYear = (int) date('Y');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_post();
    $v['name'] = post_str('name', 100);
    $v['batch'] = ascii_digits(post_str('batch', 4));
    $v['blood_group'] = post_str('blood_group', 3);
    $v['district'] = post_str('district', 30);
    $v['area'] = post_str('area', 100);
    $v['phone'] = post_str('phone', 20);
    $v['email'] = mb_strtolower(post_str('email', 190));
    $v['last_donated'] = post_str('last_donated', 10);

    if (mb_strlen($v['name']) < 2) {
        $errors[] = 'আপনার নাম লিখুন / Enter your name.';
    }
    if (!preg_match('/^\d{4}$/', $v['batch']) || (int) $v['batch'] < 1960 || (int) $v['batch'] > $thisYear + 6) {
        $errors[] = 'এসএসসি ব্যাচের সাল লিখুন, যেমন 2012 / Enter your SSC batch year, e.g. 2012.';
    }
    if (!in_array($v['blood_group'], BLOOD_GROUPS, true)) {
        $errors[] = 'রক্তের গ্রুপ বেছে নিন / Choose your blood group.';
    }
    if (!isset(district_list()[$v['district']])) {
        $errors[] = 'জেলা বেছে নিন / Choose your district.';
    }
    if (mb_strlen($v['area']) < 2) {
        $errors[] = 'এলাকা বা উপজেলা লিখুন / Enter your area or upazila.';
    }
    $phone = normalize_phone($v['phone']);
    if ($phone === null) {
        $errors[] = 'সঠিক মোবাইল নম্বর লিখুন, যেমন 01712345678 / Enter a Bangladesh mobile number.';
    }
    if (!filter_var($v['email'], FILTER_VALIDATE_EMAIL)) {
        $errors[] = 'সঠিক ইমেইল লিখুন / Enter a valid email.';
    }
    $last = null;
    if ($v['last_donated'] !== '') {
        $d = DateTimeImmutable::createFromFormat('!Y-m-d', $v['last_donated']);
        if (!$d || $d > today() || $d < today()->modify('-30 years')) {
            $errors[] = 'শেষ রক্তদানের তারিখ ঠিক নেই / Last donation date is not valid.';
        } else {
            $last = $d->format('Y-m-d');
        }
    }
    if (empty($_POST['consent'])) {
        $errors[] = 'সম্মতির ঘরে টিক দিন / Tick the consent box.';
    }

    if (!$errors && !rate_ok('signup:' . client_ip_hash(), 5, 86400)) {
        $errors[] = 'আজ এই সংযোগ থেকে অনেকবার চেষ্টা হয়েছে, কাল আবার চেষ্টা করুন / Too many sign-ups from this connection today.';
    }

    if (!$errors) {
        $pdo = db();
        $stmt = $pdo->prepare('SELECT * FROM donors WHERE email = ?');
        $stmt->execute([$v['email']]);
        $existing = $stmt->fetch();
        $mailer = new Mailer();

        if ($existing) {
            // Never change an existing donor from this public form: mail them their own link instead.
            $mailer->send(
                $v['email'],
                'আপনি আগেই রক্তদাতা তালিকায় আছেন / You are already on the donor list',
                "প্রিয় {$existing['name']},\n\n"
                . "এই ইমেইল দিয়ে আগেই রক্তদাতা হিসেবে নাম লেখানো আছে। নিচের লিংকে আপনার তথ্য দেখুন বা বদলান"
                . ($existing['verified_at'] ? '' : ' (লিংকে ক্লিক করলে নিবন্ধনও নিশ্চিত হবে)') . ":\n"
                . "This email is already on the donor list. Use the link below to see or change your details"
                . ($existing['verified_at'] ? '' : ' (opening it also confirms your sign-up)') . ":\n\n"
                . manage_url(self_donor($existing)) . "\n\n"
                . "আপনি না চাইলে এই ইমেইল উপেক্ষা করুন। If this wasn't you, ignore this email."
            );
        } else {
            $pdo->prepare(
                'INSERT INTO donors (name, batch, blood_group, district, area, phone, email, last_donated) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([$v['name'], (int) $v['batch'], $v['blood_group'], $v['district'], $v['area'], $phone, $v['email'], $last]);
            $donor = self_donor($pdo->query('SELECT * FROM donors WHERE id = ' . (int) $pdo->lastInsertId())->fetch());
            $mailer->send(
                $v['email'],
                'রক্তদাতা নিবন্ধন নিশ্চিত করুন / Confirm your blood donor sign-up',
                "প্রিয় {$v['name']},\n\n"
                . "প্রাক্তন সবুজিয়ান পরিষদের রক্তদাতা তালিকায় নাম লেখানোর জন্য ধন্যবাদ। নিশ্চিত করতে এই লিংকে ক্লিক করুন:\n"
                . "Thank you for signing up as a blood donor. Open this link to confirm:\n\n"
                . manage_url($donor) . "\n\n"
                . "নিশ্চিত না করলে আপনার কাছে কোনো অনুরোধ যাবে না। এই লিংকটি রেখে দিন: পরে তথ্য বদলাতে বা নাম মুছতে এটিই লাগবে।\n"
                . "You get no requests until you confirm. Keep this link: you need it to change your details or leave the list.\n\n"
                . "আপনি না চাইলে এই ইমেইল উপেক্ষা করুন। If this wasn't you, ignore this email."
            );
        }

        flash('<p><b>প্রায় হয়ে গেছে!</b> <span class="lat">' . e($v['email']) . '</span> ঠিকানায় একটি লিংক পাঠানো হয়েছে, সেটিতে ক্লিক করে নিশ্চিত করুন। স্প্যাম ফোল্ডারও দেখুন।</p><p lang="en">Almost done: we emailed you a link. Open it to confirm your sign-up (check spam too).</p>');
        redirect('donate.php?sent=1');
    }
}

layout_head('রক্তদাতা হোন', 'প্রাক্তন সবুজিয়ান পরিষদের রক্তদাতা তালিকায় নাম লেখান। Sign up as a blood donor.', 'donate');
if (!empty($_GET['sent']) && $_SERVER['REQUEST_METHOD'] !== 'POST'): ?>
<main class="page">
  <section class="card done" aria-labelledby="h">
    <h1 id="h">ইমেইল দেখুন</h1>
    <p class="sub" lang="en">Check your email</p>
    <p>ইমেইলের লিংকে চাপলেই নিবন্ধন শেষ। কয়েক মিনিটেও না এলে স্প্যাম ফোল্ডার দেখুন, তারপর আবার ফর্ম জমা দিন।</p>
    <p class="sub" lang="en">Open the link in the email to finish. Nothing after a few minutes? Check spam, then submit the form again.</p>
    <div class="actions">
      <a class="btn btn-ghost" href="donate.php">আবার ফর্ম<small lang="en">Form again</small></a>
      <a class="btn btn-ghost" href="./">হোম<small lang="en">Home</small></a>
    </div>
  </section>
</main>
<?php layout_foot(); exit; endif; ?>
<main class="page">
  <section class="card" aria-labelledby="h">
    <h1 id="h">রক্তদাতা হোন</h1>
    <p class="sub" lang="en">Become a donor</p>
    <p>রক্ত দরকার হলে আপনার জেলার মানানসই অনুরোধ আপনার মোবাইলে এসএমএস ও ইমেইলে আসবে। আপনার ফোন নম্বর কাউকে দেখানো হবে না: অনুরোধকারীর নম্বর আপনি পাবেন, আপনি ঠিক করবেন ফোন করবেন কি না।</p>
    <p class="sub" lang="en">Requests that match you in your district come by SMS and email. Your number is never shown; you get the seeker's number and decide whether to call.</p>
    <p class="alert alert-info">পরিষদের সদস্য? প্রোফাইলে রক্তের গ্রুপ আর ফোন থাকলে আপনি আগেই তালিকায় আছেন, আবার নাম লেখাতে হবে না। বিরতি নিতে <a href="link.php">নিজের লিংক নিন</a>। <span lang="en">Alumni members with a blood group in their profile are listed already; <a href="link.php">get your link</a> to pause.</span></p>

    <?= form_errors($errors) ?>

    <form class="stack" method="post" action="donate.php" novalidate>
      <?= csrf_field() ?><?= honeypot_field() ?>
      <label class="field">পুরো নাম <small lang="en">Full name</small>
        <input type="text" name="name" value="<?= e($v['name']) ?>" maxlength="100" autocomplete="name" required>
      </label>
      <label class="field field-short">এসএসসি ব্যাচ (সাল) <small lang="en">SSC batch year</small>
        <input type="number" name="batch" value="<?= e($v['batch']) ?>" min="1960" max="<?= $thisYear + 6 ?>" inputmode="numeric" placeholder="2012" required>
      </label>
      <?= group_chips('blood_group', $v['blood_group'], 'আপনার রক্তের গ্রুপ', 'Your blood group') ?>
      <div class="row2">
        <label class="field">জেলা <small lang="en">District you live in</small>
          <select name="district" required><?= district_options($v['district']) ?></select>
        </label>
        <label class="field">এলাকা / উপজেলা <small lang="en">Area or upazila</small>
          <input type="text" name="area" value="<?= e($v['area']) ?>" maxlength="100" placeholder="সীতাকুণ্ড" required>
        </label>
      </div>
      <div class="row2">
        <label class="field">মোবাইল নম্বর <small>অনুরোধের এসএমএস আসবে, কাউকে দেখানো হয় না · <span lang="en">gets request SMS, never shown</span></small>
          <input type="tel" name="phone" value="<?= e($v['phone']) ?>" maxlength="20" autocomplete="tel" inputmode="tel" placeholder="01712345678" required>
        </label>
        <label class="field">ইমেইল <small lang="en">Requests come here</small>
          <input type="email" name="email" value="<?= e($v['email']) ?>" maxlength="190" autocomplete="email" required>
        </label>
      </div>
      <label class="field">শেষ কবে রক্ত দিয়েছেন? <small>না দিয়ে থাকলে খালি রাখুন · <span lang="en">Last donation date, leave empty if never</span></small>
        <input type="date" name="last_donated" value="<?= e($v['last_donated']) ?>" max="<?= today()->format('Y-m-d') ?>">
      </label>
      <label class="check"><input type="checkbox" name="consent" value="1"<?= !empty($_POST['consent']) ? ' checked' : '' ?>>
        <span>আমি সবুজ শিক্ষায়তনের প্রাক্তন শিক্ষার্থী। রক্তের অনুরোধ আমার মোবাইল ও ইমেইলে পাঠাতে এবং পরিষদকে আমার তথ্য রাখতে সম্মতি দিচ্ছি। <span class="hint" lang="en">I am a Sabuj Shikshayatan alumnus and agree to get blood requests by SMS and email and to the association keeping my details.</span></span>
      </label>
      <div><button class="btn" type="submit">নাম লেখান<small lang="en">Sign up</small></button></div>
    </form>
  </section>
</main>
<?php layout_foot();
