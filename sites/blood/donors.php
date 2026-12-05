<?php
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';

/*
 * Find a donor: public list of confirmed, available donors (name, batch, group, area only;
 * never phone or email). "Send request" opens the request form for that one donor.
 */

const PER_PAGE = 30;

$group = (string) ($_GET['group'] ?? '');
$group = in_array($group, BLOOD_GROUPS, true) ? $group : '';
$district = (string) ($_GET['district'] ?? '');
$district = isset(district_list()[$district]) ? $district : '';
$q = trim(mb_substr((string) ($_GET['q'] ?? ''), 0, 60));
$page = max(1, (int) ($_GET['page'] ?? 1));

$groups = $group !== '' ? compatible_donor_groups($group) : BLOOD_GROUPS;
$list = array_values(array_filter(all_donors(), fn ($d) =>
    $d['confirmed'] && $d['available'] && !$d['opted_out']
    && in_array($d['group'], $groups, true)
    && ($district === '' || $d['district'] === $district)
    && ($q === '' || (string) $d['batch'] === ascii_digits($q)
        || str_contains(mb_strtolower($d['name'] . ' ' . $d['name_bn']), mb_strtolower($q)))));

// Ready donors first, then same group as the patient, then by batch.
usort($list, fn ($a, $b) =>
    [(int) is_eligible($b['last_donated']), (int) ($b['group'] === $group), $a['batch'], $a['name']]
    <=> [(int) is_eligible($a['last_donated']), (int) ($a['group'] === $group), $b['batch'], $b['name']]);

$total = count($list);
$ready = count(array_filter($list, fn ($d) => is_eligible($d['last_donated'])));
$pages = max(1, (int) ceil($total / PER_PAGE));
$page = min($page, $pages);
$shown = array_slice($list, ($page - 1) * PER_PAGE, PER_PAGE);

$query = fn (int $p) => 'donors.php?' . http_build_query(array_filter(['group' => $group, 'district' => $district, 'q' => $q, 'page' => $p > 1 ? $p : null]));
$groupLink = fn (string $g) => 'donors.php?' . http_build_query(array_filter(['group' => $g, 'district' => $district, 'q' => $q]));

layout_head('রক্তদাতা খুঁজুন', 'প্রাক্তন সবুজিয়ান রক্তদাতাদের তালিকা। গ্রুপ ও জেলা বেছে নিন, সরাসরি একজনকে অনুরোধ পাঠান। Find an alumni blood donor.', 'find');
?>
<main class="page page-wide">
  <section class="card" aria-labelledby="h">
    <h1 id="h">রক্তদাতা খুঁজুন</h1>
    <p class="sub" lang="en">Find a donor</p>

    <nav class="group-tabs" aria-label="রোগীর গ্রুপ (Patient's group)">
      <a href="<?= e($groupLink('')) ?>"<?= $group === '' ? ' aria-current="true"' : '' ?>>সব</a>
      <?php foreach (BLOOD_GROUPS as $g): ?>
      <a class="lat" href="<?= e($groupLink($g)) ?>"<?= $g === $group ? ' aria-current="true"' : '' ?>><?= e(group_label($g)) ?></a>
      <?php endforeach; ?>
    </nav>
    <p class="hint"><?php if ($group !== ''): ?><span class="lat"><?= e(group_label($group)) ?></span> রোগী নিতে পারেন <span class="lat"><?= e(implode(', ', array_map('group_label', $groups))) ?></span> গ্রুপের রক্ত। <span lang="en">Groups this patient can receive.</span><?php else: ?>ওপরে রোগীর গ্রুপে চাপুন, যাঁরা দিতে পারবেন শুধু তাঁরা দেখাবেন। <span lang="en">Tap the patient's group to see who can give.</span><?php endif; ?></p>

    <details class="more filter-box"<?= $district !== '' || $q !== '' ? ' open' : '' ?>>
      <summary>জেলা, নাম বা ব্যাচ দিয়ে খুঁজুন<?= $district !== '' ? ': ' . e(district_list()[$district][0]) : '' ?><?= $q !== '' ? ' · “' . e($q) . '”' : '' ?> <span class="hint" lang="en">Filter</span></summary>
    <form class="filters" method="get" action="donors.php">
      <?php if ($group !== ''): ?><input type="hidden" name="group" value="<?= e($group) ?>"><?php endif; ?>
      <label class="field">জেলা <small lang="en">District</small>
        <select name="district">
          <option value="">সব জেলা / All districts</option>
          <?= district_options($district) ?>
        </select>
      </label>
      <label class="field">নাম বা ব্যাচ <small lang="en">Name or batch</small>
        <input type="search" name="q" value="<?= e($q) ?>" maxlength="60" placeholder="2013" autocomplete="off">
      </label>
      <div><button class="btn" type="submit">খুঁজুন<small lang="en">Search</small></button></div>
    </form>
    </details>
  </section>

  <?php if ($group !== '' && $ready > 0): ?>
  <a class="send-all" href="request.php?<?= e(http_build_query(['group' => $group, 'district' => $district ?: DEFAULT_DISTRICT])) ?>">
    <span><b>সবাইকে একসাথে অনুরোধ পাঠান</b> <span lang="en">Send one request to every ready donor<?= $district !== '' ? ' in this district' : '' ?></span></span>
    <span class="go" aria-hidden="true">›</span>
  </a>
  <?php endif; ?>

  <section class="card" aria-labelledby="h2">
    <h2 class="section" id="h2"><span class="lat"><?= $total ?></span> জন দাতা, <span class="lat"><?= $ready ?></span> জন এখন দিতে পারবেন <span class="hint" lang="en"><?= $total ?> donors, <?= $ready ?> ready now</span></h2>

    <?php if (!$shown): ?>
      <p>এই খোঁজে কোনো দাতা নেই। জেলা বদলে দেখুন, অথবা <a href="request.php<?= $group !== '' ? '?' . e(http_build_query(['group' => $group])) : '' ?>">অনুরোধ পাঠান</a>: পরিষদ একটি কপি পায় এবং সাহায্যের চেষ্টা করে।</p>
      <p class="sub" lang="en">No donor matches. Try another district, or send a request: the association gets a copy and will try to help.</p>
    <?php else: ?>
    <ul class="donor-list">
      <?php foreach ($shown as $d):
          $next = next_eligible_date($d['last_donated']); ?>
      <li class="donor<?= $next ? ' resting' : '' ?>">
        <span class="badge" aria-label="রক্তের গ্রুপ <?= e($d['group']) ?>"><?= e(group_label($d['group'])) ?></span>
        <div class="who">
          <p class="name"><?= e(donor_display_name($d)) ?></p>
          <p class="hint">ব্যাচ <span class="lat"><?= (int) $d['batch'] ?></span><?= donor_place($d) !== '' ? ' · ' . e(donor_place($d)) : '' ?></p>
        </div>
        <?php if ($next): ?>
          <span class="tag tag-off"><?= e($next->format('j M')) ?> থেকে · <span lang="en">from</span></span>
        <?php else: ?>
          <a class="btn btn-blood btn-sm" href="request.php?to=<?= e(urlencode($d['key'])) ?>">অনুরোধ পাঠান<small lang="en">Send request</small></a>
        <?php endif; ?>
      </li>
      <?php endforeach; ?>
    </ul>
    <?php if ($pages > 1): ?>
    <nav class="pager" aria-label="পাতা (Pages)">
      <?php if ($page > 1): ?><a class="btn" href="<?= e($query($page - 1)) ?>">← আগের<small lang="en">Previous</small></a><?php endif; ?>
      <span class="hint">পাতা <span class="lat"><?= $page ?> / <?= $pages ?></span></span>
      <?php if ($page < $pages): ?><a class="btn" href="<?= e($query($page + 1)) ?>">পরের →<small lang="en">Next</small></a><?php endif; ?>
    </nav>
    <?php endif; ?>
    <?php endif; ?>
  </section>

  <p class="hint list-note">তালিকায় আছেন পরিষদের যাচাইকৃত সদস্যরা যাঁদের প্রোফাইলে রক্তের গ্রুপ দেওয়া আছে, এবং যাঁরা এখানে নাম লিখিয়েছেন। নিজেকে লুকাতে বা বিরতি নিতে আপনার ইমেইলের লিংক ব্যবহার করুন (<a href="link.php">লিংক পান</a>)। <span lang="en">Listed: verified alumni members with a blood group in their profile, and people who signed up here. To pause or hide yourself, use your email link (<a href="link.php">get it</a>).</span></p>
</main>
<?php layout_foot();
