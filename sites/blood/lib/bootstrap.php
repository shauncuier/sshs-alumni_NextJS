<?php
declare(strict_types=1);

/*
 * Shared setup for every page of blood.exsabujian.org.
 * Plain PHP, no framework, no JavaScript: pages are server-rendered forms.
 */

date_default_timezone_set('Asia/Dhaka');
mb_internal_encoding('UTF-8');

require __DIR__ . '/blood.php';
require __DIR__ . '/schema.php';
require __DIR__ . '/mail.php';
require __DIR__ . '/sms.php';
require __DIR__ . '/donors.php';

send_security_headers();

/** Private settings (DB, SMTP, admin password hash). Never in the repository or the web root. */
function config(): array
{
    static $config;
    if ($config === null) {
        $config = require config_path();
    }
    return $config;
}

/** Path of the private settings file (DB, SMTP, SMS, admin hash). Never in the repository or the web root. */
function config_path(): string
{
    static $found;
    if ($found !== null) {
        return $found;
    }
    $candidates = array_filter([
        getenv('BLOOD_CONFIG') ?: null,
        // Server: /home/<user>/domains/exsabujian.org/blood-private/config.php (outside public_html).
        dirname(__DIR__, 3) . '/blood-private/config.php',
        // Fallback and local dev: sites/blood/private/config.php (denied by .htaccess, git-ignored).
        dirname(__DIR__) . '/private/config.php',
    ]);
    foreach ($candidates as $path) {
        if (is_file($path)) {
            return $found = $path;
        }
    }
    http_response_code(503);
    exit('Configuration missing.');
}

function send_security_headers(): void
{
    if (headers_sent()) {
        return;
    }
    header("Content-Security-Policy: default-src 'none'; img-src 'self'; style-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: no-referrer');
    header('X-Frame-Options: DENY');
    header('Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()');
    header('Cache-Control: no-store');
}

function db(): PDO
{
    static $pdo;
    if ($pdo === null) {
        $c = config()['db'];
        $pdo = new PDO(
            sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['host'], $c['port'] ?? 3306, $c['name']),
            $c['user'],
            $c['pass'],
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
        $pdo->exec("SET time_zone = '+06:00'");
        ensure_schema($pdo);
    }
    return $pdo;
}

function e(?string $s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function today(): DateTimeImmutable
{
    return new DateTimeImmutable('today');
}

function base_url(): string
{
    return rtrim(config()['base_url'], '/');
}

function redirect(string $path): never
{
    header('Location: ' . $path, true, 303);
    exit;
}

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $secure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    session_name('bloodsid');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $secure, 'httponly' => true, 'samesite' => 'Lax']);
    session_start();
}

function csrf_token(): string
{
    start_session();
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="csrf" value="' . e(csrf_token()) . '">';
}

/** Hidden field bots fill in and people never see. */
function honeypot_field(): string
{
    return '<div class="hp" aria-hidden="true"><label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>';
}

/** Rejects a POST with a bad CSRF token or a filled honeypot. */
function check_post(): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        exit;
    }
    start_session();
    $token = $_POST['csrf'] ?? '';
    if (!is_string($token) || empty($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], $token)) {
        http_response_code(400);
        layout_head('ফর্মের মেয়াদ শেষ');
        echo '<main class="page"><section class="card"><h1>ফর্মের মেয়াদ শেষ হয়ে গেছে</h1><p lang="en">The form expired. Please go back, reload and try again.</p></section></main>';
        layout_foot();
        exit;
    }
    if (!empty($_POST['website'])) {
        http_response_code(400);
        exit;
    }
}

function post_str(string $key, int $max = 200): string
{
    $v = $_POST[$key] ?? '';
    if (!is_string($v)) {
        return '';
    }
    $v = trim(preg_replace('/\s+/u', ' ', $v) ?? '');
    return mb_substr($v, 0, $max);
}

function client_ip_hash(): string
{
    return hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . config()['secret']);
}

/**
 * Counts $count hits for $key and says whether it is still within $max per $windowSeconds.
 */
function rate_ok(string $key, int $max, int $windowSeconds, int $count = 1): bool
{
    $pdo = db();
    $now = time();
    $windowStart = $now - ($now % $windowSeconds);
    $pdo->prepare('DELETE FROM rate_limits WHERE window_start < ?')->execute([$now - 86400 * 2]);
    $pdo->prepare(
        'INSERT INTO rate_limits (k, window_start, hits) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE hits = IF(window_start = VALUES(window_start), hits + VALUES(hits), VALUES(hits)), window_start = VALUES(window_start)'
    )->execute([$key, $windowStart, $count]);
    $stmt = $pdo->prepare('SELECT hits FROM rate_limits WHERE k = ?');
    $stmt->execute([$key]);
    return (int) $stmt->fetchColumn() <= $max;
}

function flash(string $message): void
{
    start_session();
    $_SESSION['flash'] = $message;
}

function take_flash(): ?string
{
    if (session_status() !== PHP_SESSION_ACTIVE && !isset($_COOKIE['bloodsid'])) {
        return null;
    }
    start_session();
    $m = $_SESSION['flash'] ?? null;
    unset($_SESSION['flash']);
    return $m;
}

/** Renders error messages for a form. */
function form_errors(array $errors): string
{
    if (!$errors) {
        return '';
    }
    $html = '<div class="alert alert-error" role="alert"><p>ফর্মে কিছু ভুল আছে / Please fix these:</p><ul>';
    foreach ($errors as $msg) {
        $html .= '<li>' . e($msg) . '</li>';
    }
    return $html . '</ul></div>';
}

/**
 * Page top. $active marks the current section in both navs: 'find', 'request', 'donate' or ''.
 */
function layout_head(string $title, string $description = '', string $active = ''): void
{
    $cur = fn (string $k) => $k === $active ? ' aria-current="page"' : '';
    $flash = take_flash();
    $full = $title === '' ? 'রক্তদাতা | প্রাক্তন সবুজিয়ান পরিষদ' : $title . ' | রক্তদাতা, প্রাক্তন সবুজিয়ান পরিষদ';
    ?>
<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($full) ?></title>
<meta name="description" content="<?= e($description !== '' ? $description : 'প্রাক্তন সবুজিয়ান পরিষদের রক্তদাতা নেটওয়ার্ক। Blood donors from Praktan Sabujian Parishad alumni.') ?>">
<meta name="theme-color" content="#06281e">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" href="icon-32.png" type="image/png" sizes="32x32">
<link rel="stylesheet" href="assets/style.css?v=4">
</head>
<body>
<header class="top">
  <a class="brand" href="./"><img src="logo.png" alt="" width="44" height="44"><span>প্রাক্তন সবুজিয়ান পরিষদ<small>রক্তদাতা · Blood donors</small></span></a>
  <nav class="topnav" aria-label="Main">
    <a href="donors.php"<?= $cur('find') ?>>দাতা খুঁজুন<small lang="en">Find donor</small></a>
    <a href="donate.php"<?= $cur('donate') ?>>দাতা হোন<small lang="en">Donate</small></a>
    <a href="request.php" class="nav-need"<?= $cur('request') ?>>রক্ত দরকার<small lang="en">Need blood</small></a>
  </nav>
</header>
<nav class="tabbar" aria-label="Main (phone)">
  <a href="donors.php"<?= $cur('find') ?>><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>দাতা খুঁজুন</a>
  <a href="request.php" class="tab-need"<?= $cur('request') ?>><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8S5 10.6 5 15a7 7 0 0 0 14 0c0-4.4-7-12.2-7-12.2Z"/><path d="M12 11.5v7M8.5 15h7"/></svg>রক্ত দরকার</a>
  <a href="donate.php"<?= $cur('donate') ?>><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-8-4.6-8-10.4A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 8 2.5c0 5.8-8 10.4-8 10.4Z"/></svg>দাতা হোন</a>
</nav>
<?php if ($flash !== null): ?>
<div class="wrap"><div class="alert alert-ok" role="status"><?= $flash /* trusted HTML built by the app */ ?></div></div>
<?php endif;
}

function layout_foot(): void
{
    ?>
<footer>
  <div class="foot">
    <div>
      <p class="org">© প্রাক্তন সবুজিয়ান পরিষদ</p>
      <p><a href="https://www.exsabujian.org/">www.exsabujian.org</a> · <a href="mailto:info@exsabujian.org">info@exsabujian.org</a></p>
    </div>
    <p lang="en">Designed &amp; developed by <a href="https://3s-soft.com" target="_blank" rel="noopener noreferrer" class="credit">3s-Soft</a></p>
  </div>
</footer>
</body>
</html>
<?php
}
