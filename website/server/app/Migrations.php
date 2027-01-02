<?php
declare(strict_types=1);

namespace Site;

/** The tables, step by step: files in migrations/, each run once and in order. */
final class Migrations
{
    /** @return array<int,string> version => file name */
    public static function files(): array
    {
        $out = [];
        foreach (glob(ROOT . '/migrations/[0-9]*.sql') ?: [] as $file) {
            $out[(int) basename($file)] = $file;
        }
        ksort($out);
        return $out;
    }

    /** @return list<int> */
    public static function done(): array
    {
        $there = Db::value(
            "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'migrations'",
        );
        return $there ? array_map('intval', array_column(Db::rows('SELECT version FROM migrations'), 'version')) : [];
    }

    /** @return array<int,string> */
    public static function open(): array
    {
        return array_diff_key(self::files(), array_flip(self::done()));
    }

    /** @return list<string> what was run */
    public static function run(): array
    {
        Db::run(
            'CREATE TABLE IF NOT EXISTS migrations (
               version INT UNSIGNED NOT NULL PRIMARY KEY, name VARCHAR(80) NOT NULL, done_at DATETIME NOT NULL
             ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',
        );
        // MySQL keeps every table of a step that stops half way, so the next try has to know how far it came.
        Db::run(
            'CREATE TABLE IF NOT EXISTS migrations_begun (
               version INT UNSIGNED NOT NULL PRIMARY KEY, statements INT UNSIGNED NOT NULL
             ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',
        );
        if ((int) Db::value("SELECT GET_LOCK(CONCAT(DATABASE(), '.migrations'), 10)") !== 1) {
            throw new NotReady('another update of the tables is running');
        }
        try {
            $names = [];
            foreach (self::open() as $version => $file) {
                $begun = Db::value('SELECT statements FROM migrations_begun WHERE version = ?', [$version]);
                if ($begun === null) {
                    Db::insert('migrations_begun', ['version' => $version, 'statements' => 0]);
                }
                self::play($file, $begun === null ? null : (int) $begun, static function (int $n) use ($version): void {
                    Db::run('UPDATE migrations_begun SET statements = ? WHERE version = ?', [$n, $version]);
                });
                Db::insert('migrations', ['version' => $version, 'name' => basename($file), 'done_at' => Db::now()]);
                Db::run('DELETE FROM migrations_begun WHERE version = ?', [$version]);
                $names[] = basename($file);
            }
            return $names;
        } finally {
            Db::run("DO RELEASE_LOCK(CONCAT(DATABASE(), '.migrations'))");
        }
    }

    /** Takes the newest step back. Its tables are DELETED with all they hold: make a copy first. */
    public static function back(): ?string
    {
        $done = self::done();
        if ($done === []) {
            return null;
        }
        $version = max($done);
        $name = basename(self::files()[$version] ?? throw new NotReady("no file for step $version"));
        self::play(ROOT . '/migrations/back/' . $name);
        Db::run('DELETE FROM migrations WHERE version = ?', [$version]);
        return $name;
    }

    /** What MySQL says when the very thing is there already: a table, a column, an index. */
    private const THERE = [1050, 1060, 1061];

    /**
     * @param ?int $from how many statements an earlier try of this step has done; null when there was none
     * @param ?callable(int):void $done told after each statement how many are done
     */
    private static function play(string $file, ?int $from = null, ?callable $done = null): void
    {
        $sql = (string) preg_replace('/^--.*$/m', '', (string) file_get_contents($file));
        $all = array_values(array_filter(array_map(trim(...), preg_split('/;\s*$/m', $sql) ?: [])));
        foreach ($all as $i => $one) {
            if ($i < (int) $from) {
                continue;
            }
            try {
                Db::pdo()->exec($one);
            } catch (\PDOException $e) {
                // The earlier try was cut off after this statement and before it was written down.
                if ($i !== $from || !in_array((int) ($e->errorInfo[1] ?? 0), self::THERE, true)) {
                    throw $e;
                }
            }
            if ($done !== null) {
                $done($i + 1);
            }
        }
    }
}
