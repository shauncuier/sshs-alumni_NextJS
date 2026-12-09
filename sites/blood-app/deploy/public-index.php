<?php

// Server front controller for public_html/bloodbank (blood.exsabujian.org).
// The app itself lives outside the web root: domains/exsabujian.org/blood-app.

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

$app_dir = __DIR__.'/../../blood-app';

if (file_exists($maintenance = $app_dir.'/storage/framework/maintenance.php')) {
    require $maintenance;
}

require $app_dir.'/vendor/autoload.php';

/** @var Application $app */
$app = require_once $app_dir.'/bootstrap/app.php';

// Built assets (build/manifest.json) are served from this folder.
$app->usePublicPath(__DIR__);

$app->handleRequest(Request::capture());
