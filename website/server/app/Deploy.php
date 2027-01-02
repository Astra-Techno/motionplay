<?php
declare(strict_types=1);

namespace Site;

/**
 * Runs the open steps of the tables right after an upload (POST /api/tables, called by the upload script).
 * Who may: whoever can write into the private folder. The upload puts the SHA-256 of a random key into the file
 * deploy-key there, then sends the key itself. It works once, for a quarter of an hour. At the end, what is published
 * under "Search" goes into the new pages (Seo\Release).
 */
final class Deploy
{
    private const GOOD_FOR = 900;
    private const COPIES = 5;
    /** Somebody who deletes an account must not live on in old copies. */
    private const COPY_DAYS = 30;

    /** @return array<string,mixed> */
    public static function tables(): array
    {
        self::key((string) ($_SERVER['HTTP_X_DEPLOY_KEY'] ?? ''));
        if (Migrations::done() === []) {
            throw new Refused(409, 'not_set_up');
        }
        ignore_user_abort(true);
        set_time_limit(600);
        if (Migrations::open() === []) {
            return ['ok' => true, 'ran' => [], 'copy' => null] + Seo\Release::afterUpload();
        }
        $copy = self::copy();
        $ran = Migrations::run();
        Audit::add(null, 'updated the tables', 'upload', implode(', ', $ran));
        return ['ok' => true, 'ran' => $ran, 'copy' => basename($copy)] + Seo\Release::afterUpload();
    }

    private static function key(string $given): void
    {
        $file = self::folder() . '/deploy-key';
        $want = is_file($file) ? trim((string) file_get_contents($file)) : '';
        if (strlen($given) < 32 || strlen($want) !== 64 || !hash_equals($want, hash('sha256', $given))) {
            throw new Refused(403, 'key');
        }
        $age = abs(time() - (int) filemtime($file));
        // Only one of two at the same moment can delete it.
        if (!@unlink($file) || $age > self::GOOD_FOR) {
            throw new Refused(403, 'key');
        }
    }

    /**
     * The whole database as it is before the steps, as SQL for phpMyAdmin's Import. No copy, no steps.
     * shortcut: each table goes through PHP's memory, fine up to some 100,000 rows; then let mysqldump do it.
     */
    private static function copy(): string
    {
        $folder = self::folder() . '/backups';
        if (!is_dir($folder)) {
            mkdir($folder, 0700);
        }
        $name = $folder . '/before-' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(4)) . '.sql.gz';
        $out = gzopen("$name.part", 'wb6');
        chmod("$name.part", 0600);
        $write = static function (string $text) use ($out): void {
            if (gzwrite($out, $text) !== strlen($text)) {
                throw new \RuntimeException('the copy of the database could not be written');
            }
        };
        $pdo = Db::pdo();
        $pdo->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT');
        try {
            $write("SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS = 0;\nSET time_zone = '+00:00';\nSET sql_mode = 'NO_AUTO_VALUE_ON_ZERO';\n");
            foreach (Db::run('SHOW FULL TABLES WHERE Table_type = ?', ['BASE TABLE'])->fetchAll(\PDO::FETCH_COLUMN) as $table) {
                $write("\nDROP TABLE IF EXISTS `$table`;\n" . Db::row("SHOW CREATE TABLE `$table`")['Create Table'] . ";\n");
                foreach (Db::run("SELECT * FROM `$table`") as $row) {
                    $write("INSERT INTO `$table` (`" . implode('`, `', array_keys($row)) . '`) VALUES ('
                        . implode(', ', array_map(static fn($v) => $v === null ? 'NULL' : $pdo->quote((string) $v), $row)) . ");\n");
                }
            }
            $write("\nSET FOREIGN_KEY_CHECKS = 1;\n");
        } finally {
            $pdo->exec('COMMIT');
            $closed = gzclose($out);
        }
        if (!$closed || !rename("$name.part", $name)) {
            throw new \RuntimeException('the copy of the database could not be written');
        }
        self::tidy();
        return $name;
    }

    /** Old copies go. @return int how many */
    public static function tidy(): int
    {
        $files = glob(self::folder() . '/backups/before-*') ?: [];
        rsort($files);
        $gone = 0;
        foreach ($files as $n => $file) {
            if ($n >= self::COPIES || filemtime($file) < time() - self::COPY_DAYS * DAY) {
                $gone += (int) unlink($file);
            }
        }
        return $gone;
    }

    /** Where config.php is: the private folder. */
    private static function folder(): string
    {
        return dirname(getenv('SITE_CONFIG') ?: ROOT . '/config.php');
    }
}
