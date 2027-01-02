<?php
declare(strict_types=1);

namespace Site;

/**
 * The dashboard: one entry, so the checks stand in one place. A page or an action that is not in
 * the lists below does not exist; each names what a person must be allowed to do.
 */
final class Admin
{
    /** Page => what it needs ('' means: signed in). */
    private const PAGES = [
        'overview' => '', 'leads' => '', 'lead' => '', 'demos' => '', 'demo' => '', 'quotes' => '', 'quote' => '',
        'quote-print' => '', 'mails' => 'mails', 'top10' => 'top10', 'people' => 'people', 'settings' => 'settings',
        'settings-file' => 'settings', 'audit' => 'audit', 'account' => '',
    ];

    /** Action => what it needs. */
    private const ACTIONS = [
        'sign-out' => '', 'stage' => '', 'follow-up' => '', 'note' => '', 'owner' => 'assign', 'spam' => 'all',
        'delete-lead' => 'delete', 'export' => 'export', 'demo-add' => '', 'demo-save' => '', 'quote-add' => '',
        'quote-save' => '', 'quote-state' => '', 'mail-again' => 'mails', 'top10-hide' => 'top10',
        'person-add' => 'people', 'person-role' => 'people', 'person-active' => 'people', 'person-link' => 'people',
        'settings' => 'settings', 'mail-test' => 'settings', 'tables' => 'settings',
        'password' => '', 'end-sessions' => '',
    ];

    /** Said once after something worked: the address carries only the short name. */
    private const SAID = [
        'saved' => 'Saved.', 'note' => 'Note added.', 'stage' => 'Stage changed.', 'deleted' => 'The enquiry and everything about it is deleted.',
        'spam' => 'Moved to spam. It is deleted there after a while.', 'not-spam' => 'Moved back to the enquiries.',
        'demo' => 'Demo planned.', 'mail' => 'It goes out with the next minutes.', 'password' => 'Your password is changed, and other devices are signed out.',
        'ended' => 'Signed out on all other devices.', 'out' => 'You are signed out.', 'ready' => 'Everything is set up. Sign in now.',
        'tables' => 'The tables are up to date.', 'tested' => 'The test mail has gone out.', 'chosen' => 'Your password is set. Sign in now.',
    ];

    /**
     * The parts about players and games bring their own pages, actions and menu lines (app/Desk/).
     * Each has the constants PAGES, ACTIONS, SAID and MENU like the lists here, and `data` and `run`.
     */
    public const PARTS = [
        Desk\Players::class, Desk\Games::class, Desk\News::class, Desk\Figures::class, Desk\Feedback::class, Desk\Step::class, Desk\Search::class,
    ];
    /** These hold people's personal data or change every app at once: a second step at the sign-in is needed. */
    private const STEP = ['customers', 'customers-change', 'games', 'app-settings', 'news', 'figures', 'feedback'];

    /** @return array<string,mixed> one list of all parts that are there, such as PAGES */
    public static function ofParts(string $list): array
    {
        $out = [];
        foreach (self::PARTS as $part) {
            $more = class_exists($part) ? constant("$part::$list") : [];
            // MENU is a list: its lines have no names, so they follow each other.
            $out = array_is_list($more) ? [...$out, ...$more] : $out + $more;
        }
        return $out;
    }

    /** The part that has this page or action. */
    public static function partOf(string $list, string $name): ?string
    {
        foreach (self::PARTS as $part) {
            if (class_exists($part) && isset(constant("$part::$list")[$name])) {
                return $part;
            }
        }
        return null;
    }

    /** @var array<string,mixed> */
    private static array $user = [];
    private static ?string $problem = null;
    private static ?string $made = null;
    private static string $form = '';

    public static function answer(): void
    {
        header_remove('X-Powered-By');
        header("Content-Security-Policy: default-src 'none'; style-src 'self'; script-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('Referrer-Policy: same-origin');
        header('X-Robots-Tag: noindex, nofollow');
        header('Cache-Control: no-store');
        header('Cross-Origin-Opener-Policy: same-origin');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
        header('Content-Type: text/html; charset=utf-8');
        try {
            if (!Request::https() && !Config::get('allow_http')) {
                self::stop(403, 'This page needs a secure address', 'Open it with https:// at the front. If that does not work, switch on the certificate (SSL) in your hosting panel first.');
                return;
            }
            self::route();
        } catch (NotReady $e) {
            Log::error($e);
            self::stop(503, 'The dashboard is not ready', 'The private settings or the database cannot be reached. The hosting\'s error log says which. The setup guide helps: README.md in the server folder.');
        } catch (Refused $e) {
            self::stop($e->status, $e->status === 404 ? 'Not found' : 'That is not possible', $e->getMessage());
        } catch (\Throwable $e) {
            Log::error($e);
            self::stop(500, 'Something went wrong', 'It is written into the hosting\'s error log. Nothing was half saved.');
        }
    }

    private static function route(): void
    {
        $p = is_string($_GET['p'] ?? null) ? $_GET['p'] : 'overview';
        $post = Request::method() === 'POST';

        if (Migrations::done() === []) {
            if ($p !== 'setup') {
                self::go('setup');
                return;
            }
            self::outside('setup', $post);
            return;
        }
        if ($p === 'setup' || $p === 'password') {
            self::outside($p, $post);
            return;
        }
        $user = Auth::user();
        if ($user === null) {
            self::outside('sign-in', $post && ($_POST['do'] ?? '') === 'sign-in');
            return;
        }
        self::$user = $user;
        if ($p === 'sign-in') {
            $p = 'overview';
        }
        self::$form = $user['form_token'];

        if ($post) {
            self::act($p);
            return;
        }
        if (Request::method() !== 'GET' && Request::method() !== 'HEAD') {
            throw new Refused(405, 'Only GET and POST.');
        }
        self::show($p);
    }

    private static function show(string $p, int $status = 200): void
    {
        $needs = (self::PAGES + self::ofParts('PAGES'))[$p] ?? throw new Refused(404, 'There is no such page.');
        if ($needs !== '' && !Auth::may(self::$user, $needs)) {
            throw new Refused(403, 'Your role does not include this page. Ask an owner.');
        }
        if (self::wantsStep($needs) && !self::stepped(self::$user)) {
            self::go('step', ['to' => $p, 'id' => filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT) ?: null]);
            return;
        }
        if (Migrations::open() !== [] && !in_array($p, ['account', 'step'], true)) {
            $p = 'tables';
        }
        if ($p === 'settings-file') {
            self::file('settings.json', 'application/json', (string) json_encode(
                Settings::forTheWebsite(),
                JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES,
            ));
            return;
        }
        $with = ['user' => self::$user, 'q' => $_GET, 'problem' => self::$problem, 'made' => self::$made];
        $body = View::page($p, $with + Pages::data($p, $_GET, self::$user));
        http_response_code($status);
        if ($p === 'quote-print') {
            echo $body;
            return;
        }
        echo View::page('layout', $with + [
            'body' => $body, 'p' => $p, 'said' => (self::SAID + self::ofParts('SAID'))[is_string($_GET['said'] ?? null) ? $_GET['said'] : ''] ?? null,
        ]);
        if ($p === 'overview') {
            After::answer();
        }
    }

    /** Every change comes through here: signed in, sent by our own page, and allowed. */
    private static function act(string $p): void
    {
        $do = is_string($_POST['do'] ?? null) ? $_POST['do'] : '';
        self::checkForm(self::$user['form_token']);
        $needs = (self::ACTIONS + self::ofParts('ACTIONS'))[$do] ?? throw new Refused(404, 'There is no such action.');
        if ($needs !== '' && !Auth::may(self::$user, $needs)) {
            Audit::add(self::$user, 'refused', $do);
            throw new Refused(403, 'Your role does not include this. Ask an owner.');
        }
        if (self::wantsStep($needs) && !self::stepped(self::$user)) {
            self::go('step', ['to' => $p]);
            return;
        }
        try {
            Actions::run($do, self::$user, $_POST, $_GET);
        } catch (Refused $e) {
            if ($e->status !== 422 && $e->status !== 429) {
                throw $e;
            }
            // Back on the same page, with what was typed and what is wrong with it.
            self::$problem = $e->status === 429 ? 'That was too often. Try again a little later.' : $e->getMessage();
            View::$typed = $_POST;
            self::show($p, $e->status);
        }
    }

    /** Pages for people who are not signed in. */
    private static function outside(string $p, bool $post): void
    {
        // A form token of its own: random in a cookie, signed in the form.
        $name = Config::get('allow_http') ? 'desk-form' : '__Host-desk-form';
        $own = $_COOKIE[$name] ?? '';
        if (!is_string($own) || strlen($own) !== 43) {
            $own = Text::token();
            setcookie($name, $own, ['expires' => 0, 'path' => '/', 'secure' => !Config::get('allow_http'), 'httponly' => true, 'samesite' => 'Strict']);
        }
        self::$form = Config::sign('form', $own);
        $status = 200;
        if ($post) {
            try {
                self::checkForm(self::$form);
                match ($p) {
                    'sign-in' => Actions::signIn($_POST),
                    'password' => Actions::choosePassword($_GET['link'] ?? null, $_POST),
                    'setup' => Actions::setUp($_POST),
                };
                return;
            } catch (Refused $e) {
                $status = $e->status;
                self::$problem = $e->status === 429 ? 'Too many tries. Wait a quarter of an hour, then try again.' : $e->getMessage();
                View::$typed = $_POST;
            }
        }
        if ($p === 'setup' && !Actions::mayRepair() && Migrations::done() !== [] && Auth::owners() > 0) {
            throw new Refused(404, 'There is no such page.');
        }
        if ($p === 'password' && Auth::linkOwner($_GET['link'] ?? null) === null) {
            throw new Refused(404, 'This link was used already or is too old. Ask an owner for a new one.');
        }
        if ($p === 'password') {
            header('Referrer-Policy: no-referrer');
        }
        http_response_code($status);
        $said = self::SAID[is_string($_GET['said'] ?? null) ? $_GET['said'] : ''] ?? null;
        echo View::page('outside', ['p' => $p, 'problem' => self::$problem, 'said' => $said,
            'body' => View::page($p, ['problem' => self::$problem])]);
    }

    /**
     * Somebody who has set up a second step also needs it for the page People. Otherwise a stolen password
     * would be enough to make a new owner, who then sets up a second step of their own. And for the
     * settings: they say where the links in customers' mails lead to. And for the activity log: it holds the
     * reasons for what was done with customers' accounts.
     */
    private static function wantsStep(string $needs): bool
    {
        return in_array($needs, self::STEP, true) || (in_array($needs, ['people', 'settings', 'audit'], true) && Desk\Step::isOn((int) self::$user['id']));
    }

    /** The second step was done in this session, or the owner of the hosting has switched it off in config.php. @param array<string,mixed> $user */
    public static function stepped(array $user): bool
    {
        return !Config::get('accounts.two_step', true) || (class_exists(Desk\Step::class) && Desk\Step::done($user));
    }

    /** May this person see customers' addresses now: by their role, and after the second step. @param array<string,mixed> $user */
    public static function seesCustomers(array $user): bool
    {
        return Auth::may($user, 'customers') && self::stepped($user);
    }

    private static function checkForm(string $token): void
    {
        $sent = $_POST['t'] ?? '';
        if (!Request::sameOrigin() || !is_string($sent) || $token === '' || !hash_equals($token, $sent)) {
            throw new Refused(403, 'This form is too old, or was not sent by this page. Go back, load the page again and send it once more.');
        }
    }

    public static function formToken(): string
    {
        return self::$form;
    }

    /** Shows the page of a POST once, with something that is not kept anywhere (a new link). */
    public static function showMade(string $p, string $made): void
    {
        self::$made = $made;
        self::show($p);
    }

    /** @param array<string,mixed> $q */
    public static function go(string $p, array $q = []): void
    {
        header('Location: ' . View::link($p, $q), true, 303);
    }

    public static function file(string $name, string $type, string $body): void
    {
        header("Content-Type: $type; charset=utf-8");
        header("Content-Disposition: attachment; filename=\"$name\"");
        header('Content-Length: ' . strlen($body));
        echo $body;
    }

    private static function stop(int $status, string $title, string $words): void
    {
        if (!headers_sent()) {
            http_response_code($status);
            header('Content-Type: text/html; charset=utf-8');
        }
        echo View::page('stop', ['title' => $title, 'words' => $words]);
    }
}
