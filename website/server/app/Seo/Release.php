<?php
declare(strict_types=1);

namespace Site\Seo;

use Site\{Audit, Config, Db, Log, Refused, Settings};

/** From saved to published: the database on one side, the website's files on the other. Either both change or neither. */
final class Release
{
    /** The public folder with the finished pages. */
    public static function web(): string
    {
        // The setting is only for the tests and for working on it.
        return (string) Config::get('website.folder', defined('SITE_PUBLIC') ? SITE_PUBLIC : '');
    }

    public static function publisher(Build $build): Publisher
    {
        return new Publisher(self::web(), Live::folder(), $build);
    }

    public static function build(): Build
    {
        return Build::load() ?? throw new Refused(409, 'The list of the website\'s pages is missing on the hosting. Upload the website again.');
    }

    /**
     * Changes the draft. @param array<string,mixed> $user
     * @param callable(array<string,mixed>):array<string,mixed> $edit
     */
    public static function save(array $user, string $about, callable $edit): bool
    {
        $build = self::build();
        return Db::together(static function () use ($user, $about, $edit, $build): bool {
            $old = Store::draft($build, true);
            $new = Values::read($edit($old));
            $what = Values::changes($old, $new, $build);
            if ($what === []) {
                return false;
            }
            Store::put(Store::DRAFT, $new);
            Audit::add($user, 'search: saved', $about, implode('. ', $what));
            return true;
        });
    }

    /** @param array<string,mixed> $user */
    public static function discard(array $user): void
    {
        Db::together(static function () use ($user): void {
            Store::put(Store::DRAFT, Store::published(true));
            Audit::add($user, 'search: changes thrown away');
        });
    }

    /**
     * Puts the draft online, or an earlier version again. @param array<string,mixed> $user
     * @return int how many changes it was
     */
    public static function publish(array $user, ?int $back = null): int
    {
        $build = self::build();
        ignore_user_abort(true);
        $was = Store::published();
        $written = false;
        try {
            return Db::together(static function () use ($user, $back, $build, &$was, &$written): int {
                $was = Store::published(true);
                $past = Store::past(true);
                $new = $back === null ? Store::draft($build, true) : self::version($past, $back, $build);
                $wrong = Rules::all($new, $build, self::web());
                if ($wrong !== []) {
                    throw new Refused(422, ($back === null ? 'Nothing was published. ' : 'This version does not fit the website of today. ')
                        . implode(' ', array_map(static fn($w) => "{$w[0]}: {$w[1]}", array_slice($wrong, 0, 5))));
                }
                $what = Values::changes($was, $new, $build);
                $written = true;
                self::publisher($build)->publish($new);
                if ($what !== [] || $past === []) {
                    $n = ($past[0]['n'] ?? 0) + 1;
                    array_unshift($past, ['n' => $n, 'at' => Db::now(), 'who' => $user['name'], 'what' => $back === null ? $what : ["Back to version $back.", ...$what], 'values' => $new]);
                    Store::put(Store::PAST, array_slice($past, 0, Store::MOST));
                }
                Store::put(Store::LIVE, $new);
                Store::put(Store::DRAFT, $new);
                // The browser reads the IDs from here (Ids); the old place for the front page's words is empty from now on.
                Settings::save('analytics', ['ga4' => $new['ga4'], 'gtm' => $new['gtm']]);
                Settings::save('seo', ['title' => ['en' => '', 'ta' => ''], 'about' => ['en' => '', 'ta' => ''], 'google' => '']);
                Audit::add($user, $back === null ? 'search: published' : 'search: went back', $back === null ? '' : "version $back", implode('. ', $what));
                return count($what);
            });
        } catch (\Throwable $e) {
            if ($written && !$e instanceof Fault) {
                // The files are new and the database is not: the files go back.
                try {
                    self::publisher($build)->publish($was);
                } catch (Fault $f) {
                    Log::error($f);
                }
            }
            throw $e instanceof Fault ? new Refused(422, $e->getMessage()) : $e;
        }
    }

    /** @param list<array<string,mixed>> $past @return array<string,mixed> without pages that are gone since */
    private static function version(array $past, int $n, Build $build): array
    {
        foreach ($past as $h) {
            if ($h['n'] === $n) {
                $v = Values::read($h['values']);
                $v['pages'] = array_filter($v['pages'], static fn($path) => $build->page((string) $path) !== null, ARRAY_FILTER_USE_KEY);
                return $v;
            }
        }
        throw new Refused(404, 'There is no such version.');
    }

    /**
     * After an upload the pages are as built again: what was published goes into them once more (Deploy). It never stops
     * an upload. @return array{search?:string}
     */
    public static function afterUpload(): array
    {
        try {
            $build = Build::load();
            if ($build === null || !Store::began()) {
                return [];
            }
            $n = count(self::publisher($build)->publish(Store::published()));
            if ($n > 0) {
                Audit::add(null, 'search: published again', 'upload', "$n files");
            }
            return ['search' => "published again, $n files"];
        } catch (\Throwable $e) {
            Log::error($e);
            return ['search' => 'failed: ' . ($e instanceof Fault ? $e->getMessage() : 'see the error log')];
        }
    }

    /** Tells search engines which pages changed. @param array<string,mixed> $user @param callable(string,string):int|null $send */
    public static function tell(array $user, ?callable $send = null): string
    {
        $build = self::build();
        if ($send === null) {
            if (Config::get('allow_http')) {
                throw new Refused(422, 'Not from a developer\'s computer: allow_http is on in config.php.');
            }
            $send = IndexNow::post(...);
        }
        // Noted before it goes out, so that two at the same moment are one.
        [$live, $last, $paths] = Db::together(static function () use ($build): array {
            $live = Store::published(true);
            $last = (array) Store::get(Store::TOLD, true);
            if (!$live['indexNow']) {
                throw new Refused(422, 'It is switched off. Switch it on, save, and publish first.');
            }
            $wait = (int) ($last['at'] ?? 0) + IndexNow::WAIT - time();
            if ($wait > 0) {
                throw new Refused(422, 'At most once an hour. Again in ' . max(1, intdiv($wait, 60)) . ' minutes.');
            }
            $paths = IndexNow::changed($build, $live, (array) ($last['marks'] ?? []));
            if ($paths === []) {
                throw new Refused(422, 'No page has changed since the last time.');
            }
            Store::put(Store::TOLD, ['at' => time()] + $last);
            return [$live, $last, $paths];
        });
        try {
            $is = IndexNow::tell($build, $live['key'], $paths, $send);
        } catch (Fault $e) {
            $is = ['ok' => false, 'words' => $e->getMessage()];
        }
        Store::put(Store::TOLD, [
            'at' => time(), 'ok' => $is['ok'], 'words' => $is['words'],
            'marks' => $is['ok'] ? IndexNow::marks($build, $live) : ($last['marks'] ?? []),
        ]);
        Audit::add($user, 'search: told search engines', count($paths) . ' pages', $is['words']);
        return $is['ok'] ? $is['words'] : throw new Refused(422, $is['words']);
    }
}
