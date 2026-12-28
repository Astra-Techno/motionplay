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
        if ((int) Db::value("SELECT GET_LOCK(CONCAT(DATABASE(), '.migrations'), 10)") !== 1) {
            throw new NotReady('another update of the tables is running');
        }
        try {
            $names = [];
            foreach (self::open() as $version => $file) {
                self::play($file);
                Db::insert('migrations', ['version' => $version, 'name' => basename($file), 'done_at' => Db::now()]);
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

    private static function play(string $file): void
    {
        $sql = (string) preg_replace('/^--.*$/m', '', (string) file_get_contents($file));
        foreach (preg_split('/;\s*$/m', $sql) ?: [] as $one) {
            if (trim($one) !== '') {
                Db::pdo()->exec($one);
            }
        }
    }
}
