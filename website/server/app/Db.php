<?php
declare(strict_types=1);

namespace Site;

use PDO;
use PDOException;
use PDOStatement;

/** The database: MySQL 5.7 or newer, or MariaDB 10.3 or newer. Values never go into the SQL text. */
final class Db
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo !== null) {
            return self::$pdo;
        }
        $where = Config::get('db.socket')
            ? 'unix_socket=' . Config::get('db.socket')
            : 'host=' . Config::get('db.host', 'localhost') . ';port=' . (int) Config::get('db.port', 3306);
        // PHP 8.4 gave these a class of their own, PHP 8.5 complains about the old names.
        [$found, $files] = class_exists(\Pdo\Mysql::class)
            ? [\Pdo\Mysql::ATTR_FOUND_ROWS, \Pdo\Mysql::ATTR_LOCAL_INFILE]
            : [PDO::MYSQL_ATTR_FOUND_ROWS, PDO::MYSQL_ATTR_LOCAL_INFILE];
        try {
            self::$pdo = new PDO(
                "mysql:$where;dbname=" . Config::get('db.name') . ';charset=utf8mb4',
                (string) Config::get('db.user'),
                (string) Config::get('db.password'),
                [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false,
                    PDO::ATTR_TIMEOUT => 5,
                    // A changed row counts as found even when it held the same values already.
                    $found => true,
                    // Never read files of the web server for a database that asks for them.
                    $files => false,
                ],
            );
            // The same rules on every hosting: UTC, and too long or wrong values are errors.
            self::$pdo->exec(
                "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci, time_zone = '+00:00', sql_mode = 'STRICT_ALL_TABLES,NO_ZERO_DATE,NO_ZERO_IN_DATE,ERROR_FOR_DIVISION_BY_ZERO,ONLY_FULL_GROUP_BY'",
            );
        } catch (PDOException $e) {
            self::$pdo = null;
            throw new NotReady('no database (' . $e->getCode() . ')');
        }
        return self::$pdo;
    }

    /** @param array<int|string,mixed> $values */
    public static function run(string $sql, array $values = []): PDOStatement
    {
        $q = self::pdo()->prepare($sql);
        foreach ($values as $k => $v) {
            $type = match (true) {
                is_int($v), is_bool($v) => PDO::PARAM_INT,
                $v === null => PDO::PARAM_NULL,
                default => PDO::PARAM_STR,
            };
            $q->bindValue(is_int($k) ? $k + 1 : $k, is_bool($v) ? (int) $v : $v, $type);
        }
        $q->execute();
        return $q;
    }

    /**
     * @param array<int|string,mixed> $values
     * @return array<string,mixed>|null
     */
    public static function row(string $sql, array $values = []): ?array
    {
        $row = self::run($sql, $values)->fetch();
        return $row === false ? null : $row;
    }

    /**
     * @param array<int|string,mixed> $values
     * @return list<array<string,mixed>>
     */
    public static function rows(string $sql, array $values = []): array
    {
        return self::run($sql, $values)->fetchAll();
    }

    /** @param array<int|string,mixed> $values */
    public static function value(string $sql, array $values = []): mixed
    {
        $v = self::run($sql, $values)->fetchColumn();
        return $v === false ? null : $v;
    }

    /**
     * Table and column names come from the code only, never from a request.
     * @param array<string,mixed> $values
     */
    public static function insert(string $table, array $values): int
    {
        $names = array_keys($values);
        self::run(
            "INSERT INTO $table (" . implode(', ', $names) . ') VALUES ('
                . implode(', ', array_fill(0, count($names), '?')) . ')',
            array_values($values),
        );
        return (int) self::pdo()->lastInsertId();
    }

    /**
     * Only what the table has a column for. Between uploading a new version and running its step of the
     * tables, the website goes on taking enquiries.
     * @param array<string,mixed> $values
     * @return array<string,mixed>
     */
    public static function fitting(string $table, array $values): array
    {
        return array_intersect_key($values, array_flip(array_column(self::rows("SHOW COLUMNS FROM $table"), 'Field')));
    }

    /** @param array<string,mixed> $values */
    public static function update(string $table, int $id, array $values): void
    {
        $set = implode(', ', array_map(static fn(string $n) => "$n = ?", array_keys($values)));
        self::run("UPDATE $table SET $set WHERE id = ?", [...array_values($values), $id]);
    }

    /**
     * All of it or nothing. Two that wait for each other: the database stops one of them, which has changed
     * nothing then and simply starts again.
     * @template T
     * @param callable():T $work
     * @return T
     */
    public static function together(callable $work): mixed
    {
        $pdo = self::pdo();
        if ($pdo->inTransaction()) {
            return $work();
        }
        for ($try = 1;; $try++) {
            $pdo->beginTransaction();
            try {
                $out = $work();
                $pdo->commit();
                return $out;
            } catch (\Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                if ($try >= 4 || !$e instanceof PDOException || ($e->errorInfo[1] ?? 0) !== 1213) {
                    throw $e;
                }
                usleep(random_int(2_000, 20_000) * $try);
            }
        }
    }

    /** Says so in plain words when this database (a text like "5.6.51" or "10.11.6-MariaDB") is too old. */
    public static function tooOld(string $version): ?string
    {
        // Some MariaDB servers put an old MySQL number in front: "5.5.5-10.6.12-MariaDB".
        $maria = stripos($version, 'mariadb') !== false;
        preg_match('/\d+\.\d+(\.\d+)?/', (string) preg_replace('/^5\.5\.5-(?=\d)/', '', $version), $m);
        [$name, $least] = $maria ? ['MariaDB', '10.3'] : ['MySQL', '5.7'];
        return version_compare($m[0] ?? '0', $least, '>=') ? null
            : "Your hosting's database is $name " . ($m[0] ?? '(unknown)') . ", which is too old. The dashboard needs MySQL 5.7 or MariaDB 10.3, or newer. Ask your hosting to move the database to a newer version. Nothing was changed.";
    }

    /** Is this error "such a value is there already"? */
    public static function isTwice(PDOException $e): bool
    {
        return ($e->errorInfo[1] ?? 0) === 1062;
    }

    public static function now(int $shift = 0): string
    {
        return gmdate('Y-m-d H:i:s', time() + $shift);
    }
}
