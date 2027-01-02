<?php
declare(strict_types=1);

namespace Site\Seo;

/**
 * Puts what is published into the finished files of the website: the pages, robots.txt and sitemap.xml, and nothing
 * else. It always starts from the build's own version of a file, which it keeps by its mark, never from one that it
 * changed before. All files or none: new ones are written beside the old ones, read again, and only then take their
 * places; the old ones wait in the private folder until everything has been checked. No database in here.
 *
 * In the private folder `seo`: originals/ (the build's files that are changed now), state.json (what was written),
 * live.json (see Live), and, only while it works or after a power cut, journal.json with before/.
 */
final class Publisher
{
    private const STATE = 'state.json';
    private const JOURNAL = 'journal.json';
    private readonly string $web;

    /** @param (\Closure(string,string):bool)|null $rename only the tests give one, to break in the middle */
    public function __construct(string $web, private readonly string $own, private readonly Build $build, private readonly ?\Closure $rename = null)
    {
        $this->web = rtrim($web, '/');
    }

    /** @return array<string,mixed> what was written last: `files` name => mark */
    public function state(): array
    {
        $none = ['files' => [], 'build' => '', 'at' => '', 'live' => '', 'values' => ''];
        $is = is_file("$this->own/" . self::STATE) ? json_decode((string) file_get_contents("$this->own/" . self::STATE), true) : null;
        return is_array($is) ? $is + $none : $none;
    }

    /**
     * Do the files of the website say what is published? `new`: an upload brought a new build, or the same one again, over the
     * changed files. `half`: the last time was broken off. `open`: never published, or something else is published.
     * @param array<string,mixed> $values
     */
    public function stands(array $values): string
    {
        if (is_file("$this->own/" . self::JOURNAL)) {
            return 'half';
        }
        $state = $this->state();
        foreach ($state['files'] as $file => $mark) {
            if ($this->mark((string) $file) !== $mark) {
                return 'new';
            }
        }
        Live::forget();
        return $state['values'] === self::sum($values) && $state['live'] === self::sum(Live::in($this->own)) ? 'right' : 'open';
    }

    /** Why nothing could be written here, or null. Asked before anybody types a word. */
    public function shut(): ?string
    {
        $folders = [$this->web];
        foreach ($this->build->groups() as $paths) {
            $folders[] = dirname($this->web . '/' . $this->build->page($paths[0])['file']);
        }
        foreach ($folders as $f) {
            if (!is_dir($f) || !is_file("$f/index.html")) {
                return 'The pages of the website do not lie where the dashboard looks for them, or not all of them are there.';
            }
            if (!is_writable($f) || !is_writable("$f/index.html")) {
                return 'The hosting does not let the dashboard change the website\'s files (' . ($f === $this->web ? 'the public folder' : substr($f, strlen($this->web))) . '). Ask the hosting to run PHP as the owner of the files; on shared hostings that is usual.';
            }
        }
        try {
            $this->makeFolder($this->own);
        } catch (Fault $e) {
            return $e->getMessage();
        }
        return null;
    }

    /**
     * @param array<string,mixed> $values checked before (Rules::all). What this build does not have any more is passed over.
     * @return list<string> the files of the website that changed
     */
    public function publish(array $values): array
    {
        $this->makeFolder($this->own);
        $this->makeFolder("$this->own/originals");
        $lock = @fopen("$this->own/lock", 'c');
        if ($lock === false || !flock($lock, LOCK_EX | LOCK_NB)) {
            throw new Fault('Somebody else is publishing at this moment. Try again in a minute.');
        }
        try {
            $this->repair();
            return $this->work($values);
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
            Live::forget();
        }
    }

    /** @param array<string,mixed> $values @return list<string> */
    private function work(array $values): array
    {
        $touched = $this->state()['files'];
        $wanted = $this->wanted($values, array_keys($touched));
        $write = $marks = [];
        foreach ($wanted as $file => [$original, $is]) {
            if ($is !== $original) {
                $marks[$file] = self::sum($is);
            }
            if ($this->mark($file) !== self::sum($is)) {
                $write[$this->place($file)] = $is;
            }
        }
        $files = array_map(fn(string $f): string => substr($f, strlen($this->web) + 1), array_keys($write));
        $live = Live::from($values, $this->build);
        // Last, so that they stand only when the pages do.
        $write["$this->own/" . Live::FILE] = self::json($live);
        $write["$this->own/" . self::STATE] = self::json(['build' => $this->build->id(), 'at' => gmdate('Y-m-d H:i:s'), 'live' => self::sum($live), 'values' => self::sum($values), 'files' => $marks]);
        $this->exchange($write);
        $this->forgetOriginals(array_keys($marks));
        return $files;
    }

    /**
     * Every file that is changed now or was before: the build's own version, and how it has to be.
     * @param array<string,mixed> $values @param list<string> $touched
     * @return array<string,array{0:string,1:string}>
     */
    private function wanted(array $values, array $touched): array
    {
        $out = [];
        $live = Live::from($values, $this->build);
        $hidden = array_keys(array_filter($live['pages'], static fn($p) => !empty($p['hidden'])));
        $touched = array_flip($touched);
        foreach ($this->build->pages() as $path => $p) {
            $set = $live['pages'][$path] ?? [];
            $gone = $p['open'] ? array_keys(array_filter($this->build->group($p['group']), static fn($other) => $other !== $path && in_array($other, $hidden, true))) : [];
            $proof = $path === '/' ? array_filter(['google-site-verification' => $values['google'], 'msvalidate.01' => $values['bing']]) : [];
            if ($set === [] && $gone === [] && $proof === [] && !isset($touched[$p['file']])) {
                continue;
            }
            $original = $this->original($p['file']);
            $is = Head::write($original, $p, $this->build->site(), $set, $gone, $proof);
            if ($p['open']) {
                Head::check($is, $original, $p, $this->build->site(), $set);
            }
            $out[$p['file']] = [$original, $is];
        }
        $other = $values['training'] !== '' && $values['training'] !== $this->build->is['training'];
        if ($other || isset($touched['robots.txt'])) {
            $original = $this->original('robots.txt');
            $out['robots.txt'] = [$original, $other ? $this->build->is['robots'][$values['training']] : $original];
        }
        if ($hidden !== [] || isset($touched['sitemap.xml'])) {
            $original = $this->original('sitemap.xml');
            $out['sitemap.xml'] = [$original, $this->map($original, $hidden)];
        }
        return $out;
    }

    /** The site map without these pages, also not as another language of a page. @param list<string> $hidden */
    private function map(string $original, array $hidden): string
    {
        $at = array_map(fn(string $p): string => $this->build->site() . $p, $hidden);
        $left = 0;
        $out = (string) preg_replace_callback('#[ \t]*<url>\s*<loc>([^<]*)</loc>.*?</url>\n?#s', static function (array $m) use ($at, &$left): string {
            if (in_array($m[1], $at, true)) {
                return '';
            }
            $left++;
            return (string) preg_replace_callback('#\s*<xhtml:link [^>]*href="([^"]*)"[^>]*/>#', static fn(array $l): string => in_array($l[1], $at, true) ? '' : $l[0], $m[0]);
        }, $original, -1, $all);
        if ($left !== $all - count($hidden) || !str_ends_with(rtrim($out), '</urlset>')) {
            throw new Fault('The site map would not be right afterwards.');
        }
        return $out;
    }

    /** The build's own version of a file: as it lies there, or as we kept it. */
    private function original(string $file): string
    {
        $mark = $this->build->files()[$file] ?? throw new Fault("$file is no file of the website.");
        $kept = "$this->own/originals/$mark";
        $now = (string) @file_get_contents($this->place($file));
        if (self::sum($now) === $mark) {
            if (!is_file($kept)) {
                $this->put("$kept.part", $now);
                @rename("$kept.part", $kept) || throw new Fault('The private folder cannot be written.');
            }
            return $now;
        }
        $old = is_file($kept) ? (string) file_get_contents($kept) : '';
        return self::sum($old) === $mark ? $old : throw new Fault("The website's files and the dashboard's list of pages are not from the same upload ($file). Wait until the upload is done, or upload the website again.");
    }

    private function mark(string $file): string
    {
        $at = $this->place($file);
        return is_file($at) ? (string) hash_file('sha256', $at) : '';
    }

    /** Where a file lies. Only pages, robots.txt and sitemap.xml that the build knows, and only inside the public folder. */
    private function place(string $file): string
    {
        $at = "$this->web/$file";
        if (!preg_match('#^(?:(?:[a-z0-9-]+/)*index\.html|robots\.txt|sitemap\.xml)$#D', $file) || !isset($this->build->files()[$file])) {
            throw new Fault('This is no file that the dashboard may change.');
        }
        $root = realpath($this->web);
        $folder = realpath(dirname($at));
        if ($root === false || $folder === false || ($folder !== $root && !str_starts_with($folder, "$root/")) || is_link($at)) {
            throw new Fault("$file does not lie in the public folder.");
        }
        return $at;
    }

    /** All of them or none. @param array<string,string> $write file => content */
    private function exchange(array $write): void
    {
        $steps = [];
        foreach (array_keys($write) as $n => $file) {
            $steps[] = ['file' => $file, 'new' => dirname($file) . '/.seo-' . bin2hex(random_bytes(6)) . '.tmp', 'old' => is_file($file) ? "$this->own/before/$n" : null];
        }
        $this->makeFolder("$this->own/before");
        $this->put("$this->own/" . self::JOURNAL, self::json($steps));
        try {
            foreach ($steps as $s) {
                $this->put($s['new'], $write[$s['file']]);
                if ($s['old'] !== null) {
                    $this->put($s['old'], (string) file_get_contents($s['file']));
                    // Others on the same hosting can read it exactly as far as before.
                    @chmod($s['new'], (int) fileperms($s['file']) & 0777);
                } else {
                    @chmod($s['new'], 0600);
                }
            }
            foreach ($steps as $s) {
                $this->move($s['new'], $s['file']) || throw new Fault('A file of the website cannot be replaced. Everything is as it was.');
            }
            foreach ($steps as $s) {
                hash_file('sha256', $s['file']) === self::sum($write[$s['file']]) || throw new Fault('A file was not as it had to be after writing. Everything is as it was.');
            }
        } catch (\Throwable $e) {
            $this->repair();
            throw $e instanceof Fault ? $e : new Fault('The website\'s files cannot be written. Everything is as it was.', 0, $e);
        }
        // From here on it counts.
        $this->clear($steps);
    }

    /** What was broken off goes back to how it was before. Also after a power cut: the next one who publishes comes by here. */
    private function repair(): void
    {
        $file = "$this->own/" . self::JOURNAL;
        if (!is_file($file)) {
            return;
        }
        $steps = json_decode((string) file_get_contents($file), true);
        // Half a journal was written before anything else was touched.
        $steps = is_array($steps) ? $steps : [];
        foreach ($steps as $s) {
            if ($s['old'] === null) {
                @unlink($s['file']);
            } elseif (is_file($s['old']) && !is_file($s['new']) && hash_file('sha256', $s['old']) !== @hash_file('sha256', $s['file'])) {
                // Its new version has taken its place already.
                $this->put("{$s['new']}.back", (string) file_get_contents($s['old']));
                @chmod("{$s['new']}.back", (int) @fileperms($s['file']) & 0777 ?: 0644);
                @rename("{$s['new']}.back", $s['file']) || throw new Fault('The website\'s files cannot be put back. Upload the website again.');
            }
        }
        $this->clear($steps);
    }

    /** @param list<array<string,mixed>> $steps */
    private function clear(array $steps): void
    {
        @unlink("$this->own/" . self::JOURNAL);
        foreach ($steps as $s) {
            @unlink($s['new']);
            $s['old'] === null || @unlink($s['old']);
        }
    }

    private function move(string $from, string $to): bool
    {
        return $this->rename !== null ? ($this->rename)($from, $to) : @rename($from, $to);
    }

    private function put(string $file, string $content): void
    {
        if (@file_put_contents($file, $content) !== strlen($content) || @file_get_contents($file) !== $content) {
            throw new Fault('The website\'s files cannot be written: no right to, or no room on the hosting. Everything is as it was.');
        }
    }

    private function makeFolder(string $folder): void
    {
        if (!is_dir($folder) && !@mkdir($folder, 0700) && !is_dir($folder) || !is_writable($folder)) {
            throw new Fault('The private folder on the hosting cannot be written.');
        }
    }

    /** Only the originals of changed files are needed. @param list<string> $files */
    private function forgetOriginals(array $files): void
    {
        $keep = array_intersect_key($this->build->files(), array_flip($files));
        foreach (glob("$this->own/originals/*") ?: [] as $f) {
            in_array(basename($f), $keep, true) || @unlink($f);
        }
    }

    private static function sum(mixed $of): string
    {
        return hash('sha256', is_string($of) ? $of : self::json($of));
    }

    private static function json(mixed $of): string
    {
        return (string) json_encode($of, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    }
}
