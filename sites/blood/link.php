<?php
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';

/*
 * "Get my link": a donor (sign-up or alumni member) enters their email and gets their private
 * manage link by email. The page answers the same whether or not the email is on the list.
 */

$email = '';
$errors = [];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_post();
    $email = mb_strtolower(post_str('email', 190));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors[] = 'সঠিক ইমেইল লিখুন / Enter a valid email.';
    } elseif (!rate_ok('link:' . client_ip_hash(), 5, 86400) || !rate_ok('link:' . hash('sha256', $email), 3, 86400)) {
        $errors[] = 'আজ অনেকবার চেষ্টা হয়েছে, কাল আবার চেষ্টা করুন / Too many tries today, try tomorrow.';
    }

    if (!$errors) {
        $found = array_values(array_filter(all_donors(), fn ($d) => mb_strtolower($d['email']) === $email));
        if ($found) {
            $mailer = new Mailer();
            $lines = '';
            foreach ($found as $d) {
                $lines .= donor_display_name($d) . ' (' . $d['group'] . "):\n" . manage_url($d) . "\n\n";
            }
            $mailer->send(
                $email,
                'আপনার রক্তদাতা পাতার লিংক / Your blood donor link',
                "প্রিয় {$found[0]['name']},\n\n"
                . "এই লিংকে আপনার রক্তদাতা তথ্য দেখুন, বিরতি নিন, শেষ রক্তদান লিখুন বা তালিকা থেকে বের হন:\n"
                . "Open this link to see your donor details, pause, record a donation or leave the list:\n\n"
                . $lines
                . "লিংকটি কাউকে দেবেন না। আপনি না চাইলে এই ইমেইল উপেক্ষা করুন।\n"
                . "Keep this link private. If this wasn't you, ignore this email.\n\n"
                . 'প্রাক্তন সবুজিয়ান পরিষদ · ' . base_url()
            );
            $mailer->close();
        }
        flash('<p>এই ইমেইল রক্তদাতা তালিকায় থাকলে কয়েক মিনিটের মধ্যে লিংক পৌঁছাবে। স্প্যাম ফোল্ডারও দেখুন।</p><p lang="en">If this email is on the donor list, the link arrives in a few minutes. Check spam too.</p>');
        redirect('link.php?sent=1');
    }
}

layout_head('আমার দাতা লিংক');
?>
<main class="page">
  <section class="card" aria-labelledby="h">
    <h1 id="h">আমার দাতা লিংক</h1>
    <p class="sub" lang="en">My donor link</p>
    <p>রক্তদাতা তালিকায় আপনার নাম আছে? ইমেইল দিন, আপনার নিজের পাতার লিংক পাঠানো হবে। সেখানে বিরতি নিতে, শেষ রক্তদান লিখতে বা তালিকা থেকে বের হতে পারবেন। পরিষদের সদস্যরা মূল সাইটের ইমেইলটি দিন।</p>
    <p class="sub" lang="en">On the donor list? Enter your email to get the link to your own page, where you can pause, record a donation or leave. Alumni members: use the email of your exsabujian.org account.</p>
    <?= form_errors($errors) ?>
    <form class="stack" method="post" action="link.php" novalidate>
      <?= csrf_field() ?><?= honeypot_field() ?>
      <label class="field">ইমেইল <small lang="en">Email</small>
        <input type="email" name="email" value="<?= e($email) ?>" maxlength="190" autocomplete="email" required>
      </label>
      <div><button class="btn" type="submit">লিংক পাঠান<small lang="en">Email my link</small></button></div>
    </form>
  </section>
</main>
<?php layout_foot();
