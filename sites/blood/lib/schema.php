<?php
declare(strict_types=1);

/** Creates the tables on first use, so a fresh database needs no manual step. */
function ensure_schema(PDO $pdo): void
{
    $marker = sys_get_temp_dir() . '/blood-schema-v1-' . md5(config()['db']['name'] . config()['db']['host']);
    if (is_file($marker)) {
        return;
    }

    $pdo->exec(<<<SQL
        CREATE TABLE IF NOT EXISTS donors (
            id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            name          VARCHAR(100) NOT NULL,
            batch         SMALLINT UNSIGNED NOT NULL,
            blood_group   VARCHAR(3) NOT NULL,
            district      VARCHAR(30) NOT NULL,
            area          VARCHAR(100) NOT NULL,
            phone         VARCHAR(15) NOT NULL,
            email         VARCHAR(190) NOT NULL,
            last_donated  DATE NULL,
            available     TINYINT(1) NOT NULL DEFAULT 1,
            verified_at   DATETIME NULL,
            token_version INT UNSIGNED NOT NULL DEFAULT 1,
            created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY donors_email (email),
            KEY donors_match (district, blood_group, available)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        SQL);

    $pdo->exec(<<<SQL
        CREATE TABLE IF NOT EXISTS blood_requests (
            id             INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            blood_group    VARCHAR(3) NOT NULL,
            units          TINYINT UNSIGNED NOT NULL,
            hospital       VARCHAR(150) NOT NULL,
            district       VARCHAR(30) NOT NULL,
            needed_by      DATE NOT NULL,
            contact_name   VARCHAR(100) NOT NULL,
            contact_phone  VARCHAR(15) NOT NULL,
            note           VARCHAR(500) NOT NULL DEFAULT '',
            notified       SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            texted         SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            status         VARCHAR(10) NOT NULL DEFAULT 'open',
            ip_hash        CHAR(64) NOT NULL,
            created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            KEY requests_created (created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        SQL);

    $pdo->exec(<<<SQL
        CREATE TABLE IF NOT EXISTS rate_limits (
            k             VARCHAR(100) NOT NULL PRIMARY KEY,
            window_start  INT UNSIGNED NOT NULL,
            hits          INT UNSIGNED NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=ascii
        SQL);

    @touch($marker);
}
