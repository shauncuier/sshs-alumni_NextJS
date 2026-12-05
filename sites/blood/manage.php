<?php
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';
header('X-Robots-Tag: noindex, nofollow');

/*
 * A donor's own page, reached only from the secret link in their emails.
 * Sign-ups ("d") can change their details or delete them. Alumni members ("m") come from the
 * main site's profile, which this app never writes to: here they can pause, record a donation
 * or leave the list (stored in member_prefs); name, group, phone and area change on the main site.
 */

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
    <p>লিংকটি পুরোনো বা ভুল, অথবা নামটি তালিকা থেকে মুছে ফেলা হয়েছে। নতুন লিংক পেতে <a href="link.php">আমার লিংক</a> পাতায় ইমেইল দিন।</p>
    <p class="sub" lang="en">It is old or wrong, or the donor was removed. Get a fresh one on the <a href="link.php">my link</a> page.</p>
  </section>
</main>
<?php
    layout_foot();
    exit;
}

$pdo = db();
$isMember = $donor['kind'] === 'm';
$id = $donor['id'];
$errors = [];
$justVerified = false;

if (!$isMember && !$donor['confirmed']) {
    $pdo->prepare('UPDATE donors SET verified_at = NOW() WHERE id = ? AND verified_at IS NULL')->execute([$id]);
    $donor['confirmed'] = true;
    $justVerified = true;
}

$v = $donor;
$self = 'manage.php?t=' . $token;

/** Validated last-donation date (Y-m-d) or null; adds an error when it is not valid. */
$parseLast = function (string $raw) use (&$errors): ?string {
    if ($raw === '') {
        return null;
    }
    $d = DateTimeImmutable::createFromFormat('!Y-m-d', $raw);
    if (!$d || $d > today() || $d < today()->modify('-30 years')) {
        $errors[] = 'শেষ রক্তদানের তারিখ ঠিক নেই / Last donation date is not valid.';
        return null;
    }
    return $d->format('Y-m-d');
};

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_post();
    $action = $_POST['action'] ?? '';

    if ($action === 'donated_today') {
        if ($isMember) {
            save_member_pref($id, ['last_donated' => today()->format('Y-m-d')]);
        } else {
            $pdo->prepare('UPDATE donors SET last_donated = CURDATE() WHERE id = ?')->execute([$id]);
        }
        flash('<p>ধন্যবাদ! আজকের রক্তদান লেখা হলো। ' . DONATION_GAP_DAYS . ' দিন পর আবার অনুরোধ পাবেন।</p><p lang="en">Thank you! Today\'s donation is saved; requests resume after ' . DONATION_GAP_DAYS . ' days.</p>');
        redirect($self);
    } elseif ($action === 'delete' || $action === 'leave') {
        if (empty($_POST['confirm'])) {
            $errors[] = 'নিশ্চিত করতে ঘরে টিক দিন / Tick the box to confirm.';
        } elseif ($isMember) {
            save_member_pref($id, ['opted_out' => 1, 'available' => 0]);
            flash('<p>আপনাকে রক্তদাতা তালিকা থেকে সরানো হয়েছে, আর কোনো অনুরোধ আসবে না। ফিরতে চাইলে এই লিংকটিই আবার খুলুন।</p><p lang="en">You left the donor list and will get no more requests. Open this same link to come back.</p>');
            redirect($self);
        } else {
            $pdo->prepare('DELETE FROM donors WHERE id = ?')->execute([$id]);
            flash('<p>আপনার নাম ও সব তথ্য তালিকা থেকে মুছে ফেলা হয়েছে। এতদিন পাশে থাকার জন্য ধন্যবাদ।</p><p lang="en">Your details were deleted from the donor list. Thank you for standing by.</p>');
            redirect('./');
        }
    } elseif ($action === 'rejoin' && $isMember) {
        save_member_pref($id, ['opted_out' => 0, 'available' => 1]);
        flash('<p>স্বাগতম! আপনি আবার রক্তদাতা তালিকায় আছেন।</p><p lang="en">Welcome back: you are on the donor list again.</p>');
        redirect($self);
    } elseif ($action === 'update' && $isMember) {
        $v['last_donated'] = post_str('last_donated', 10);
        $v['available'] = !empty($_POST['available']);
        $last = $parseLast($v['last_donated']);
        if (!$errors) {
            save_member_pref($id, ['available' => $v['available'] ? 1 : 0, 'last_donated' => $last]);
            flash('<p>আপনার তথ্য সংরক্ষণ হয়েছে।</p><p lang="en">Your details are saved.</p>');
            redirect($self);
        }
    } elseif ($action === 'update') {
        $v['district'] = post_str('district', 30);
        $v['area'] = post_str('area', 100);
        $v['phone'] = post_str('phone', 20);
        $v['last_donated'] = post_str('last_donated', 10);
        $v['available'] = !empty($_POST['available']);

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
        $last = $parseLast($v['last_donated']);
        if (!$errors) {
            $pdo->prepare('UPDATE donors SET district = ?, area = ?, phone = ?, last_donated = ?, available = ? WHERE id = ?')
                ->execute([$v['district'], $v['area'], $phone, $last, $v['available'] ? 1 : 0, $id]);
            flash('<p>আপনার তথ্য সংরক্ষণ হয়েছে।</p><p lang="en">Your details are saved.</p>');
            redirect($self);
        }
    }
}

$next = next_eligible_date($donor['last_donated']);
$status = $donor['opted_out']
    ? '<span class="tag tag-off">তালিকার বাইরে · Left the list</span>'
    : (!$donor['available']
        ? '<span class="tag tag-off">বিরতিতে · Paused</span>'
        : ($next ? '<span class="tag tag-off">' . e($next->format('j M Y')) . ' থেকে আবার · Eligible again</span>' : '<span class="tag tag-ok">অনুরোধ পাবেন · Receiving requests</span>'));

layout_head('আমার দাতা তথ্য');
?>
<main class="page">
  <?php if ($justVerified): ?>
  <p class="alert alert-ok"><b>নিবন্ধন নিশ্চিত হয়েছে, ধন্যবাদ!</b> এখন থেকে মানানসই অনুরোধ আপনার মোবাইলে ও ইমেইলে আসবে। এই পাতার লিংকটি রেখে দিন। <span lang="en">You are confirmed. Matching requests will now reach you by SMS and email. Keep this page's link.</span></p>
  <?php endif; ?>

  <section class="card" aria-labelledby="h">
    <h1 id="h">আমার দাতা তথ্য</h1>
    <p class="sub" lang="en">My donor details</p>
    <dl class="facts">
      <dt>নাম</dt><dd><?= e(donor_display_name($donor)) ?></dd>
      <dt>ব্যাচ</dt><dd class="lat"><?= (int) $donor['batch'] ?></dd>
      <dt>গ্রুপ</dt><dd class="lat"><?= e(group_label($donor['group'])) ?></dd>
      <dt>এলাকা</dt><dd><?= e(donor_place($donor) ?: '—') ?></dd>
      <dt>অবস্থা</dt><dd><?= $status ?></dd>
    </dl>
    <?php if ($isMember): ?>
      <p class="hint">আপনি পরিষদের সদস্য, আপনার প্রোফাইলে রক্তের গ্রুপ দেওয়া আছে, তাই তালিকায় আছেন। নাম, গ্রুপ, ফোন বা এলাকা বদলাতে <a href="https://www.exsabujian.org/profile">exsabujian.org-এ প্রোফাইল</a> বদলান; কিছুক্ষণের মধ্যে এখানে দেখাবে। <span lang="en">You are listed because your alumni profile has a blood group. Change name, group, phone or area in your profile on exsabujian.org.</span></p>
    <?php else: ?>
      <p class="hint">নাম, ব্যাচ, গ্রুপ বা ইমেইল বদলাতে নাম মুছে আবার লিখুন, অথবা info@exsabujian.org-এ লিখুন। <span lang="en">To change name, batch, group or email, delete and sign up again, or email us.</span></p>
    <?php endif; ?>

    <?php if (!$donor['opted_out']): ?>
    <form method="post" action="manage.php" class="actions">
      <?= csrf_field() ?><input type="hidden" name="t" value="<?= e($token) ?>"><input type="hidden" name="action" value="donated_today">
      <button class="btn btn-blood" type="submit">আজ রক্ত দিয়েছি<small lang="en">I donated today</small></button>
    </form>
    <?php endif; ?>
  </section>

  <?php if ($donor['opted_out']): ?>
  <section class="card" aria-labelledby="h2">
    <h2 class="section" id="h2">তালিকায় ফিরুন <span class="hint" lang="en">Rejoin</span></h2>
    <p>আপনি এখন তালিকার বাইরে, কোনো অনুরোধ আসবে না। ফিরতে চাইলে নিচে চাপুন।</p>
    <form method="post" action="manage.php">
      <?= csrf_field() ?><input type="hidden" name="t" value="<?= e($token) ?>"><input type="hidden" name="action" value="rejoin">
      <button class="btn" type="submit">আবার রক্তদাতা হই<small lang="en">Rejoin the list</small></button>
    </form>
  </section>
  <?php else: ?>
  <section class="card" aria-labelledby="h2">
    <h2 class="section" id="h2">তথ্য বদলান <span class="hint" lang="en">Update</span></h2>
    <?= form_errors($errors) ?>
    <form class="stack" method="post" action="manage.php" novalidate>
      <?= csrf_field() ?><input type="hidden" name="t" value="<?= e($token) ?>"><input type="hidden" name="action" value="update">
      <?php if (!$isMember): ?>
      <div class="row2">
        <label class="field">জেলা <small lang="en">District</small>
          <select name="district"><?= district_options((string) $v['district']) ?></select>
        </label>
        <label class="field">এলাকা / উপজেলা <small lang="en">Area</small>
          <input type="text" name="area" value="<?= e($v['area']) ?>" maxlength="100">
        </label>
      </div>
      <?php endif; ?>
      <div class="row2">
        <?php if (!$isMember): ?>
        <label class="field">মোবাইল নম্বর <small lang="en">Never shown</small>
          <input type="tel" name="phone" value="<?= e($v['phone']) ?>" maxlength="20" inputmode="tel">
        </label>
        <?php endif; ?>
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
    <?php if ($isMember): ?>
    <h2 class="section" id="h3">তালিকা থেকে বের হন <span class="hint" lang="en">Leave the list</span></h2>
    <form class="stack" method="post" action="manage.php">
      <?= csrf_field() ?><input type="hidden" name="t" value="<?= e($token) ?>"><input type="hidden" name="action" value="leave">
      <label class="check"><input type="checkbox" name="confirm" value="1">
        <span>হ্যাঁ, আমাকে রক্তদাতা তালিকায় দেখাবেন না, কোনো অনুরোধ পাঠাবেন না। <span class="hint" lang="en">Yes, hide me from the donor list and send no requests.</span></span>
      </label>
      <div><button class="btn btn-danger" type="submit">বের হন<small lang="en">Leave</small></button></div>
    </form>
    <?php else: ?>
    <h2 class="section" id="h3">তালিকা থেকে নাম মুছুন <span class="hint" lang="en">Leave the list</span></h2>
    <form class="stack" method="post" action="manage.php">
      <?= csrf_field() ?><input type="hidden" name="t" value="<?= e($token) ?>"><input type="hidden" name="action" value="delete">
      <label class="check"><input type="checkbox" name="confirm" value="1">
        <span>হ্যাঁ, আমার সব তথ্য স্থায়ীভাবে মুছে দিন। <span class="hint" lang="en">Yes, permanently delete my details.</span></span>
      </label>
      <div><button class="btn btn-danger" type="submit">মুছে দিন<small lang="en">Delete</small></button></div>
    </form>
    <?php endif; ?>
  </section>
  <?php endif; ?>
</main>
<?php layout_foot();
