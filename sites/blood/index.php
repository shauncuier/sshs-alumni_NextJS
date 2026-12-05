<?php
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';

$counts = array_fill_keys(BLOOD_GROUPS, 0);
foreach (all_donors() as $d) {
    if (donor_ready($d)) {
        $counts[$d['group']]++;
    }
}
$total = array_sum($counts);

layout_head('');
?>
<main>
  <section class="hero" aria-labelledby="title">
    <div class="drop" aria-hidden="true">
      <svg viewBox="0 0 120 160" role="presentation">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#e8283f"/>
            <stop offset="1" stop-color="#8e0c1d"/>
          </linearGradient>
        </defs>
        <g class="beat">
          <path d="M60 4C60 4 10 66 10 102a50 50 0 0 0 100 0C110 66 60 4 60 4Z" fill="url(#g)"/>
          <path d="M34 104a26 26 0 0 0 20 25" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="6" stroke-linecap="round"/>
          <path d="M60 86v32M44 102h32" stroke="#fff" stroke-width="9" stroke-linecap="round"/>
        </g>
      </svg>
    </div>

    <div>
      <h1 id="title">রক্ত দরকার? সবুজিয়ানরাই পাশে আছে।</h1>
      <p class="en-title" lang="en">Blood donors from our own alumni.</p>
      <p class="lead">পরিষদের যাচাইকৃত সদস্যরা, যাঁদের প্রোফাইলে রক্তের গ্রুপ আছে, আর যাঁরা এখানে নাম লিখিয়েছেন, সবাই রক্তদাতা তালিকায়। রক্ত দরকার হলে জেলার সব মানানসই দাতাকে অনুরোধ পাঠান, অথবা তালিকা থেকে একজনকে বেছে নিন। দাতা এসএমএস ও ইমেইল পেয়ে আপনাকে ফোন করবেন।</p>
      <p class="lead-en" lang="en">Verified alumni members with a blood group in their profile, and everyone who signs up here, are on the donor list. Send a request to every matching donor in the district, or pick one from the list: they get an SMS and email and call you.</p>

      <div class="actions">
        <a class="btn btn-blood" href="request.php">রক্তের অনুরোধ পাঠান<small lang="en">Request blood</small></a>
        <a class="btn" href="donors.php">দাতা খুঁজুন<small lang="en">Find a donor</small></a>
        <a class="btn btn-ghost" href="donate.php">রক্তদাতা হোন<small lang="en">Become a donor</small></a>
      </div>

      <ul class="groups" aria-label="গ্রুপ অনুযায়ী দাতা (Donors by blood group)">
        <?php foreach ($counts as $g => $n): ?>
        <li><a href="donors.php?group=<?= e(urlencode($g)) ?>"><b><?= e(rtrim($g, '+-')) ?><span><?= substr($g, -1) === '+' ? '+' : '−' ?></span></b><small><?= $n ?> জন</small></a></li>
        <?php endforeach; ?>
      </ul>
      <p class="groups-note">এখন <span class="lat"><?= $total ?></span> জন দাতা প্রস্তুত। দাতার ফোন নম্বর কোথাও দেখানো হয় না। <span lang="en">Donor phone numbers are never shown.</span></p>
    </div>
  </section>

  <section class="how" aria-label="কীভাবে কাজ করে (How it works)">
    <div>
      <h2><span class="n">১</span>দাতা হোন</h2>
      <p>নাম, ব্যাচ, রক্তের গ্রুপ আর জেলা দিয়ে নাম লেখান, তারপর ইমেইলের লিংকে ক্লিক করে নিশ্চিত করুন।</p>
      <p lang="en">Sign up with your batch, blood group and district, then confirm from your email.</p>
    </div>
    <div>
      <h2><span class="n">২</span>অনুরোধ পাঠান</h2>
      <p>রোগীর গ্রুপ, হাসপাতাল আর আপনার ফোন নম্বর দিন। শেষ রক্তদানের ১২০ দিন পেরোনো মানানসই দাতারা এসএমএস ও ইমেইল পাবেন।</p>
      <p lang="en">Give the patient's group, hospital and your phone. Matching donors who are 120 days past their last donation get an SMS and email.</p>
    </div>
    <div>
      <h2><span class="n">৩</span>দাতা ফোন করবেন</h2>
      <p>যিনি দিতে পারবেন তিনি সরাসরি আপনাকে ফোন করবেন। পরিষদও প্রতিটি অনুরোধের কপি পায়।</p>
      <p lang="en">A donor who can help calls you directly. The association gets a copy of every request.</p>
    </div>
  </section>
</main>
<?php layout_foot();
