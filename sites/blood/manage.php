<?php
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';
header('X-Robots-Tag: noindex, nofollow');

$token = (string) ($_GET['t'] ?? $_POST['t'] ?? '');
$donor = donor_by_token($token);

if (!$donor) {
    http_response_code(404);
    layout_head('লিংক কাজ করছে না');
    ?>
<main class="page">
  <section class="card">
    <h1>লিংকটি কাজ করছে না</h1>
    <p class="sub" lang="en">This link does not work.</p>
    <p>লিংকটি পুরোনো বা ভুল, অথবা নামটি তালিকা থেকে মুছে ফেলা হয়েছে। নতুন লিংক পেতে একই ইমেইল দিয়ে আবার <a href="donate.php">দাতা ফর্ম</a> জমা দিন।</p>
    <p class="sub" lang="en">It is old or wrong, or the donor was removed. Submit the <a href="donate.php">donor form</a> again with the same email to get a fresh link.</p>
  </section>
</main>
<?php
    layout_foot();
    exit;
}

$pdo = db();
$id = (int) $donor['id'];
$errors = [];
$justVerified = false;

if ($donor['verified_at'] === null) {
    $pdo->prepare('UPDATE donors SET verified_at = NOW() WHERE id = ? AND verified_at IS NULL')->execute([$id]);
    $donor['verified_at'] = date('Y-m-d H:i:s');
    $justVerified = true;
}

$v = $donor;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_post();
    $action = $_POST['action'] ?? '';

    if ($action === 'delete') {
        if (empty($_POST['confirm'])) {
            $errors[] = 'মুছতে নিশ্চিতকরণের ঘরে টিক দিন / Tick the box to confirm.';
        } else {
            $pdo->prepare('DELETE FROM donors WHERE id = ?')->execute([$id]);
            flash('<p>আপনার নাম ও সব তথ্য তালিকা থেকে মুছে ফেলা হয়েছে। এতদিন পাশে থাকার জন্য ধন্যবাদ।</p><p lang="en">Your details were deleted from the donor list. Thank you for standing by.</p>');
            redirect('./');
        }
    } elseif ($action === 'donated_today') {
        $pdo->prepare('UPDATE donors SET last_donated = CURDATE() WHERE id = ?')->execute([$id]);
        flash('<p>ধন্যবাদ! আজকের রক্তদান লেখা হলো। ' . DONATION_GAP_DAYS . ' দিন পর আবার অনুরোধ পাবেন।</p><p lang="en">Thank you! Today\'s donation is saved; requests resume after ' . DONATION_GAP_DAYS . ' days.</p>');
        redirect('manage.php?t=' . $token);
    } elseif ($action === 'update') {
        $v['district'] = post_str('district', 30);
        $v['area'] = post_str('area', 100);
        $v['phone'] = post_str('phone', 20);
        $v['last_donated'] = post_str('last_donated', 10);
        $v['available'] = empty($_POST['available']) ? 0 : 1;

        if (!isset(district_list()[$v['district']])) {
            $errors[] = 'জেলা বেছে নিন / Choose your district.';
        }
        if (mb_strlen($v['area']) < 2) {
            $errors[] = 'এলাকা বা উপজেলা লিখুন / Enter your area or upazila.';
        }
        $phone = normalize_phone($v['phone']);
        if ($phone === null) {
            $errors[] = 'সঠিক মোবাইল নম্বর লিখুন / Enter a Bangladesh mobile number.';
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
        if (!$errors) {
            $pdo->prepare('UPDATE donors SET district = ?, area = ?, phone = ?, last_donated = ?, available = ? WHERE id = ?')
                ->execute([$v['district'], $v['area'], $phone, $last, $v['available'], $id]);
            flash('<p>আপনার তথ্য সংরক্ষণ হয়েছে।</p><p lang="en">Your details are saved.</p>');
            redirect('manage.php?t=' . $token);
        }
    }
}

$next = next_eligible_date($donor['last_donated']);
$status = !$donor['available']
    ? '<span class="tag tag-off">বিরতিতে · Paused</span>'
    : ($next ? '<span class="tag tag-off">' . e($next->format('j M Y')) . ' থেকে আবার · Eligible again</span>' : '<span class="tag tag-ok">অনুরোধ পাবেন · Receiving requests</span>');

layout_head('আমার দাতা তথ্য');
?>
<main class="page">
  <?php if ($justVerified): ?>
  <p class="alert alert-ok"><b>নিবন্ধন নিশ্চিত হয়েছে, ধন্যবাদ!</b> এখন থেকে মানানসই অনুরোধ আপনার ইমেইলে আসবে। এই পাতার লিংকটি রেখে দিন। <span lang="en">You are confirmed. Matching requests will now reach your email. Keep this page's link.</span></p>
  <?php endif; ?>

  <section class="card" aria-labelledby="h">
    <h1 id="h">আমার দাতা তথ্য</h1>
    <p class="sub" lang="en">My donor details</p>
    <dl class="facts">
      <dt>নাম</dt><dd><?= e($donor['name']) ?></dd>
      <dt>ব্যাচ</dt><dd class="lat"><?= e((string) $donor['batch']) ?></dd>
      <dt>গ্রুপ</dt><dd class="lat"><?= e(group_label($donor['blood_group'])) ?></dd>
      <dt>ইমেইল</dt><dd class="lat"><?= e($donor['email']) ?></dd>
      <dt>অবস্থা</dt><dd><?= $status ?></dd>
    </dl>
    <p class="hint">নাম, ব্যাচ, গ্রুপ বা ইমেইল বদলাতে নাম মুছে আবার লিখুন, অথবা info@exsabujian.org-এ লিখুন। <span lang="en">To change name, batch, group or email, delete and sign up again, or email us.</span></p>

    <form method="post" action="manage.php" class="actions">
      <?= csrf_field() ?><input type="hidden" name="t" value="<?= e($token) ?>"><input type="hidden" name="action" value="donated_today">
      <button class="btn btn-blood" type="submit">আজ রক্ত দিয়েছি<small lang="en">I donated today</small></button>
    </form>
  </section>

  <section class="card" aria-labelledby="h2">
    <h2 class="section" id="h2">তথ্য বদলান <span class="hint" lang="en">Update</span></h2>
    <?= form_errors($errors) ?>
    <form class="stack" method="post" action="manage.php" novalidate>
      <?= csrf_field() ?><input type="hidden" name="t" value="<?= e($token) ?>"><input type="hidden" name="action" value="update">
      <div class="row2">
        <label class="field">জেলা <small lang="en">District</small>
          <select name="district"><?= district_options($v['district']) ?></select>
        </label>
        <label class="field">এলাকা / উপজেলা <small lang="en">Area</small>
          <input type="text" name="area" value="<?= e($v['area']) ?>" maxlength="100">
        </label>
      </div>
      <div class="row2">
        <label class="field">মোবাইল নম্বর <small lang="en">Never shown</small>
          <input type="tel" name="phone" value="<?= e($v['phone']) ?>" maxlength="20" inputmode="tel">
        </label>
        <label class="field">শেষ রক্তদান <small lang="en">Last donation</small>
          <input type="date" name="last_donated" value="<?= e((string) $v['last_donated']) ?>" max="<?= today()->format('Y-m-d') ?>">
        </label>
      </div>
      <label class="check"><input type="checkbox" name="available" value="1"<?= $v['available'] ? ' checked' : '' ?>>
        <span>আমি অনুরোধ পেতে চাই। টিক তুলে দিলে বিরতিতে থাকবেন। <span class="hint" lang="en">Send me requests. Untick to pause.</span></span>
      </label>
      <div><button class="btn" type="submit">সংরক্ষণ<small lang="en">Save</small></button></div>
    </form>
  </section>

  <section class="card" aria-labelledby="h3">
    <h2 class="section" id="h3">তালিকা থেকে নাম মুছুন <span class="hint" lang="en">Leave the list</span></h2>
    <form class="stack" method="post" action="manage.php">
      <?= csrf_field() ?><input type="hidden" name="t" value="<?= e($token) ?>"><input type="hidden" name="action" value="delete">
      <label class="check"><input type="checkbox" name="confirm" value="1">
        <span>হ্যাঁ, আমার সব তথ্য স্থায়ীভাবে মুছে দিন। <span class="hint" lang="en">Yes, permanently delete my details.</span></span>
      </label>
      <div><button class="btn btn-danger" type="submit">মুছে দিন<small lang="en">Delete</small></button></div>
    </form>
  </section>
</main>
<?php layout_foot();
