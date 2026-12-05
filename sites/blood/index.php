<?php
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';

// For each patient group: how many ready donors can give to it (compatible groups, not just the same group).
$byGroup = array_fill_keys(BLOOD_GROUPS, 0);
$total = 0;
foreach (all_donors() as $d) {
    if (donor_ready($d)) {
        $byGroup[$d['group']]++;
        $total++;
    }
}
$canGive = [];
foreach (BLOOD_GROUPS as $g) {
    $canGive[$g] = array_sum(array_map(fn ($dg) => $byGroup[$dg], compatible_donor_groups($g)));
}

layout_head('');
?>
<main class="home">
  <section class="hero" aria-labelledby="title">
    <div class="hero-title">
      <h1 id="title">রক্ত দরকার? রোগীর গ্রুপে চাপুন।</h1>
      <p class="en-title" lang="en">Need blood? Tap the patient's group.</p>
    </div>
    <div class="hero-lead">
      <p class="lead">প্রাক্তন সবুজিয়ানদের মধ্যে কারা এখন রক্ত দিতে পারবেন তা দেখাবে। একজনকে বেছে অনুরোধ পাঠান, অথবা জেলার সবাইকে একসাথে। দাতা এসএমএস পেয়ে আপনাকে ফোন করবেন।</p>
      <p class="lead-en" lang="en">See which alumni can give right now. Ask one of them, or everyone in the district at once. The donor gets an SMS and calls you.</p>
    </div>

    <div class="picker" aria-labelledby="pick">
      <p class="picker-head" id="pick">রোগীর রক্তের গ্রুপ <small lang="en">Patient's group</small></p>
      <ul class="picker-grid">
        <?php foreach (BLOOD_GROUPS as $g): ?>
        <li><a href="donors.php?group=<?= e(urlencode($g)) ?>">
          <b class="lat"><?= e(rtrim($g, '+-')) ?><span><?= substr($g, -1) === '+' ? '+' : '−' ?></span></b>
          <small><span class="lat"><?= $canGive[$g] ?></span> জন</small>
        </a></li>
        <?php endforeach; ?>
      </ul>
      <p class="picker-foot">প্রতিটি গ্রুপের নিচে লেখা, এখন কতজন সেই রোগীকে রক্ত দিতে পারবেন। মোট <span class="lat"><?= $total ?></span> জন দাতা এখন প্রস্তুত। দাতার ফোন নম্বর কোথাও দেখানো হয় না। <span lang="en">Donor phone numbers are never shown.</span></p>
    </div>
  </section>

  <section class="paths" aria-label="অন্যান্য কাজ (More)">
    <a class="path path-need" href="request.php">
      <b>জেলার সব দাতাকে একসাথে অনুরোধ</b>
      <span>হাসপাতাল আর আপনার নম্বর দিন, মানানসই সব প্রস্তুত দাতা এসএমএস ও ইমেইল পাবেন।</span>
      <span lang="en">Send one request to every matching donor in the district.</span>
    </a>
    <a class="path" href="donate.php">
      <b>রক্তদাতা হোন</b>
      <span>পরিষদের সদস্য হলে প্রোফাইলের রক্তের গ্রুপ থেকেই আপনি তালিকায় আছেন। অন্যরা এখানে নাম লেখান।</span>
      <span lang="en">Members are listed from their profile already; others sign up here.</span>
    </a>
    <a class="path" href="link.php">
      <b>আমি দাতা: বিরতি বা শেষ রক্তদান</b>
      <span>ইমেইল দিন, নিজের পাতার লিংক পাবেন। সেখানে বিরতি নিন বা রক্তদানের তারিখ লিখুন।</span>
      <span lang="en">Get your link to pause or record a donation.</span>
    </a>
  </section>

  <section class="how" aria-labelledby="how">
    <h2 id="how">কীভাবে কাজ করে <small lang="en">How it works</small></h2>
    <ol>
      <li><b>গ্রুপ বেছে নিন</b><span>রোগীর গ্রুপে চাপলে যাঁরা দিতে পারবেন তাঁদের তালিকা আসে। শেষ রক্তদানের ১২০ দিন না পেরোলে কাউকে প্রস্তুত দেখানো হয় না।</span></li>
      <li><b>অনুরোধ পাঠান</b><span>হাসপাতাল, তারিখ আর আপনার মোবাইল নম্বর দিন। দাতা এসএমএস ও ইমেইলে সব পান, পরিষদও একটি কপি পায়।</span></li>
      <li><b>দাতা ফোন করবেন</b><span>যিনি দিতে পারবেন তিনি সরাসরি আপনাকে ফোন করবেন। তাঁর নম্বর আপনাকে খুঁজতে হবে না।</span></li>
    </ol>
  </section>
</main>
<?php layout_foot();
