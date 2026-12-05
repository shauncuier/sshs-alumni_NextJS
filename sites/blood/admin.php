<?php
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';
header('X-Robots-Tag: noindex, nofollow');

start_session();
$pdo = db();
$hash = (string) (config()['admin_password_hash'] ?? '');
$isAdmin = !empty($_SESSION['blood_admin']) && $hash !== '';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_post();
    $action = $_POST['action'] ?? '';

    if ($action === 'login') {
        if (!rate_ok('login:' . client_ip_hash(), 10, 3600)) {
            $error = 'অনেকবার চেষ্টা হয়েছে, এক ঘণ্টা পরে আবার চেষ্টা করুন / Too many tries, wait an hour.';
        } elseif ($hash !== '' && password_verify((string) ($_POST['password'] ?? ''), $hash)) {
            session_regenerate_id(true);
            $_SESSION['blood_admin'] = true;
            redirect('admin.php');
        } else {
            $error = 'পাসওয়ার্ড ঠিক নয় / Wrong password.';
        }
    } elseif ($isAdmin) {
        $id = (int) ($_POST['id'] ?? 0);
        switch ($action) {
            case 'logout':
                $_SESSION = [];
                session_destroy();
                redirect('admin.php');
            case 'toggle':
                $pdo->prepare('UPDATE donors SET available = 1 - available WHERE id = ?')->execute([$id]);
                break;
            case 'delete_donor':
                $pdo->prepare('DELETE FROM donors WHERE id = ?')->execute([$id]);
                flash('দাতা মুছে ফেলা হয়েছে / Donor deleted.');
                break;
            case 'close':
                $pdo->prepare("UPDATE blood_requests SET status = IF(status = 'open', 'closed', 'open') WHERE id = ?")->execute([$id]);
                break;
            case 'delete_request':
                $pdo->prepare('DELETE FROM blood_requests WHERE id = ?')->execute([$id]);
                flash('অনুরোধ মুছে ফেলা হয়েছে / Request deleted.');
                break;
        }
        redirect('admin.php' . (isset($_GET['tab']) ? '?tab=' . urlencode((string) $_GET['tab']) : ''));
    }
}

if (!$isAdmin) {
    layout_head('অ্যাডমিন');
    ?>
<main class="page">
  <section class="card" aria-labelledby="h">
    <h1 id="h">অ্যাডমিন</h1>
    <p class="sub" lang="en">Admin sign-in</p>
    <?php if ($hash === ''): ?>
      <p class="alert alert-error">কনফিগে অ্যাডমিন পাসওয়ার্ড সেট করা নেই। <span lang="en">No admin password is set in the config.</span></p>
    <?php else: ?>
      <?php if ($error !== ''): ?><p class="alert alert-error" role="alert"><?= e($error) ?></p><?php endif; ?>
      <form class="stack" method="post" action="admin.php">
        <?= csrf_field() ?><input type="hidden" name="action" value="login">
        <label class="field">পাসওয়ার্ড <small lang="en">Password</small>
          <input type="password" name="password" autocomplete="current-password" required>
        </label>
        <div><button class="btn" type="submit">ঢুকুন<small lang="en">Sign in</small></button></div>
      </form>
    <?php endif; ?>
  </section>
</main>
<?php
    layout_foot();
    exit;
}

$tab = ($_GET['tab'] ?? '') === 'requests' ? 'requests' : 'donors';
$stats = $pdo->query(
    "SELECT
        (SELECT COUNT(*) FROM donors) AS donors,
        (SELECT COUNT(*) FROM donors WHERE verified_at IS NOT NULL AND available = 1) AS ready,
        (SELECT COUNT(*) FROM donors WHERE verified_at IS NULL) AS unconfirmed,
        (SELECT COUNT(*) FROM blood_requests) AS requests,
        (SELECT COUNT(*) FROM blood_requests WHERE status = 'open') AS open_requests"
)->fetch();

function admin_button(string $action, int $id, string $label, string $tab, string $class = 'btn btn-ghost btn-sm'): string
{
    return '<form method="post" action="admin.php?tab=' . e($tab) . '">' . csrf_field()
        . '<input type="hidden" name="action" value="' . e($action) . '"><input type="hidden" name="id" value="' . $id . '">'
        . '<button class="' . e($class) . '" type="submit">' . e($label) . '</button></form>';
}

layout_head('অ্যাডমিন');
?>
<main class="page-wide">
  <div class="admin-bar">
    <div>
      <h1>অ্যাডমিন</h1>
      <p class="hint lat">
        Donors <?= (int) $stats['donors'] ?> · ready <?= (int) $stats['ready'] ?> · unconfirmed <?= (int) $stats['unconfirmed'] ?>
        · requests <?= (int) $stats['requests'] ?> (open <?= (int) $stats['open_requests'] ?>)
      </p>
    </div>
    <div class="actions">
      <a class="btn btn-sm<?= $tab === 'donors' ? '' : ' btn-ghost' ?>" href="admin.php">দাতা · Donors</a>
      <a class="btn btn-sm<?= $tab === 'requests' ? '' : ' btn-ghost' ?>" href="admin.php?tab=requests">অনুরোধ · Requests</a>
      <form method="post" action="admin.php"><?= csrf_field() ?><input type="hidden" name="action" value="logout"><button class="btn btn-ghost btn-sm" type="submit">বের হন · Sign out</button></form>
    </div>
  </div>

<?php if ($tab === 'donors'):
    $rows = $pdo->query('SELECT * FROM donors ORDER BY created_at DESC LIMIT 500')->fetchAll(); ?>
  <div class="table-wrap">
    <table>
      <thead><tr><th>নাম · Name</th><th>Batch</th><th>Group</th><th>District / area</th><th>Phone</th><th>Email</th><th>Last donated</th><th>Status</th><th></th></tr></thead>
      <tbody>
      <?php foreach ($rows as $r): ?>
        <tr>
          <td><?= e($r['name']) ?></td>
          <td class="lat"><?= (int) $r['batch'] ?></td>
          <td class="lat"><b><?= e(group_label($r['blood_group'])) ?></b></td>
          <td><?= e(district_list()[$r['district']][1] ?? $r['district']) ?><br><span class="hint"><?= e($r['area']) ?></span></td>
          <td class="lat"><?= e($r['phone']) ?></td>
          <td class="lat"><?= e($r['email']) ?></td>
          <td class="lat"><?= e($r['last_donated'] ?? '—') ?></td>
          <td>
            <?php if ($r['verified_at'] === null): ?><span class="tag tag-red">unconfirmed</span>
            <?php elseif (!$r['available']): ?><span class="tag tag-off">paused</span>
            <?php elseif (!is_eligible($r['last_donated'])): ?><span class="tag tag-off">resting</span>
            <?php else: ?><span class="tag tag-ok">ready</span><?php endif; ?>
          </td>
          <td>
            <?= admin_button('toggle', (int) $r['id'], $r['available'] ? 'Pause' : 'Resume', 'donors') ?>
            <?= admin_button('delete_donor', (int) $r['id'], 'Delete', 'donors', 'btn btn-danger btn-sm') ?>
          </td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="9">এখনও কোনো দাতা নেই · No donors yet.</td></tr><?php endif; ?>
      </tbody>
    </table>
  </div>
<?php else:
    $rows = $pdo->query('SELECT * FROM blood_requests ORDER BY created_at DESC LIMIT 300')->fetchAll(); ?>
  <div class="table-wrap">
    <table>
      <thead><tr><th>#</th><th>When</th><th>Group</th><th>Bags</th><th>Hospital</th><th>Needed by</th><th>Contact</th><th>Sent</th><th>Status</th><th></th></tr></thead>
      <tbody>
      <?php foreach ($rows as $r): ?>
        <tr>
          <td class="lat"><?= (int) $r['id'] ?></td>
          <td class="lat"><?= e(date('j M, H:i', strtotime($r['created_at']))) ?></td>
          <td class="lat"><b><?= e(group_label($r['blood_group'])) ?></b></td>
          <td class="lat"><?= (int) $r['units'] ?></td>
          <td><?= e($r['hospital']) ?><br><span class="hint"><?= e(district_list()[$r['district']][1] ?? $r['district']) ?></span><?php if ($r['note'] !== ''): ?><br><span class="hint"><?= e($r['note']) ?></span><?php endif; ?></td>
          <td class="lat"><?= e($r['needed_by']) ?></td>
          <td><?= e($r['contact_name']) ?><br><span class="lat"><?= e($r['contact_phone']) ?></span></td>
          <td class="lat">✉ <?= (int) $r['notified'] ?><br>SMS <?= (int) $r['texted'] ?></td>
          <td><span class="tag <?= $r['status'] === 'open' ? 'tag-red' : 'tag-off' ?>"><?= e($r['status']) ?></span></td>
          <td>
            <?= admin_button('close', (int) $r['id'], $r['status'] === 'open' ? 'Close' : 'Reopen', 'requests') ?>
            <?= admin_button('delete_request', (int) $r['id'], 'Delete', 'requests', 'btn btn-danger btn-sm') ?>
          </td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="10">এখনও কোনো অনুরোধ নেই · No requests yet.</td></tr><?php endif; ?>
      </tbody>
    </table>
  </div>
<?php endif; ?>
</main>
<?php layout_foot();
