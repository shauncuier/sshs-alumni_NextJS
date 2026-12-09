#!/bin/bash
# Server deploy for blood.exsabujian.org, run by a one-time Hostinger cron job after
# blood-app.zip is unpacked into domains/exsabujian.org/blood-app. Safe to run again.
#
# First run: writes .env from blood-private/config.php, backs up the database, swaps the
# old plain-PHP app (public_html/bloodbank -> bloodbank-old) for this one, migrates
# (old tables become legacy_*), imports the old data and syncs members.
#
# Rollback (old app back, with its tables):
#   cd public_html && mv bloodbank bloodbank-broken && mv bloodbank-old bloodbank
#   cd ../blood-app && php artisan config:clear && APP_ENV=local php artisan migrate:rollback --force
# (production blocks migrate:rollback; APP_ENV=local lifts that for this one command.)
# Full restore if needed: the .sql file the backup step wrote in blood-private/backups.
set -euo pipefail

PHP=/opt/alt/php83/usr/bin/php
[ -x "$PHP" ] || PHP=php
ROOT="$HOME/domains/exsabujian.org"
APP="$ROOT/blood-app"
WEB="$ROOT/public_html/bloodbank"
OLD="$ROOT/public_html/bloodbank-old"
NEW="$ROOT/public_html/bloodbank-new"

trap 'echo "!! FAILED at line $LINENO. Site may be in maintenance mode: check, then php artisan up or roll back."' ERR

cd "$APP"
echo "== $(date -u +%FT%TZ) $($PHP -r 'echo PHP_VERSION;')"

echo "== env"
$PHP artisan blood:install

echo "== backup"
$PHP artisan blood:backup

echo "== maintenance on"
$PHP artisan down --retry=60

echo "== web root"
rm -rf "$NEW"
cp -r "$APP/public" "$NEW"
cp "$APP/deploy/public-index.php" "$NEW/index.php"
cp "$APP/deploy/public.htaccess" "$NEW/.htaccess"
if [ -d "$OLD" ]; then
    # Not the first deploy: bloodbank is already this app.
    [ -d "$WEB/.well-known" ] && cp -r "$WEB/.well-known" "$NEW/"
    rm -rf "$WEB"
else
    [ -d "$WEB/.well-known" ] && cp -r "$WEB/.well-known" "$NEW/"
    mv "$WEB" "$OLD"
fi
mv "$NEW" "$WEB"

echo "== migrate"
$PHP artisan migrate --force

echo "== import old data"
$PHP artisan blood:import-legacy

echo "== members"
$PHP artisan members:sync || echo "members:sync failed; the 10-minute cron retries it"

echo "== cache"
$PHP artisan optimize

echo "== maintenance off"
$PHP artisan up

echo "== done"
