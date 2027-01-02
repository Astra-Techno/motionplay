<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{After, Config, Log, Migrations, NotReady, Refused, Request};

/**
 * The app's and the account pages' own endpoints: /api/v1/... and /v1/...
 * (docs/account-growth-platform/API_CONTRACTS.md). Each part lists its routes; an address that no
 * part lists does not exist.
 */
final class Router
{
    /** Parts that exist, in any order. Each has `routes()`. */
    private const PARTS = [
        SignIn::class, Account::class, Access::class, Players::class, Progress::class, Usage::class,
        News::class, Feedback::class, AdminApi::class,
    ];
    /** The newest step of the tables that these endpoints need. */
    private const TABLES = 8;

    /** What a handler gives back beside its body. */
    public static int $status = 200;
    public static string $method = 'GET';
    /** Set by a handler that wrote a mail: it goes out after the answer. */
    public static bool $after = false;

    public static function answer(string $path): void
    {
        header('Vary: Origin, X-Client');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
        header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
        $head = [];
        try {
            if (!Config::get('accounts.on', false)) {
                throw new Refused(503, 'accounts_off');
            }
            if (!Request::https() && !Config::get('allow_http')) {
                throw new Refused(403, 'https_only');
            }
            Caller::start();
            if (Request::method() === 'OPTIONS') {
                Caller::preflight();
                http_response_code(204);
                return;
            }
            if (!in_array(self::TABLES, Migrations::done(), true)) {
                throw new NotReady('the tables need a step');
            }
            self::$method = self::method();
            [$work, $with] = self::find($path, self::$method);
            $body = ['ok' => true] + $work(...$with);
            $status = self::$status;
        } catch (Refused $e) {
            $status = $e->status;
            $body = ['ok' => false, 'error' => $e->getMessage()];
            if ($e->fields !== []) {
                $body['fields'] = $e->fields;
            }
            if ($e instanceof Problem) {
                $body += $e->more;
            }
            if ($e->retryAfter > 0) {
                $body['retryAfter'] = $e->retryAfter;
                $head['Retry-After'] = (string) $e->retryAfter;
            }
        } catch (\Throwable $e) {
            Log::error($e);
            $status = 503;
            $body = ['ok' => false, 'error' => 'unavailable'];
        }
        if ($status === 304) {
            // The caller has it already: no body, and nothing said about one.
            http_response_code(304);
            header_remove('Content-Type');
            return;
        }
        $text = (string) json_encode(
            $body,
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PRESERVE_ZERO_FRACTION,
        );
        foreach ($head as $name => $value) {
            header("$name: $value");
        }
        http_response_code($status);
        header('Content-Length: ' . strlen($text));
        echo $text;
        if (self::$after) {
            After::answer();
        }
    }

    /** Many shared hostings (LiteSpeed) refuse PATCH and DELETE, so our own clients send POST with the real one beside it. */
    private static function method(): string
    {
        $real = strtoupper((string) ($_SERVER['HTTP_X_HTTP_METHOD_OVERRIDE'] ?? ''));
        return Request::method() === 'POST' && in_array($real, ['PATCH', 'DELETE'], true) ? $real : Request::method();
    }

    /** @return array{0:callable,1:list<string>} */
    private static function find(string $path, string $method): array
    {
        $there = [];
        foreach (self::PARTS as $part) {
            if (!class_exists($part)) {
                continue;
            }
            foreach ($part::routes() as [$wants, $shape, $work]) {
                // {id}: small letters, digits and dashes only.
                $one = '#^' . preg_replace('/\\\\\{\w+\\\\\}/', '([a-z0-9-]{1,40})', preg_quote($shape, '#')) . '$#D';
                if (!preg_match($one, $path, $m)) {
                    continue;
                }
                if ($wants === $method) {
                    return [$work, array_slice($m, 1)];
                }
                $there[] = $wants;
            }
        }
        if ($there !== []) {
            header('Allow: ' . implode(', ', array_unique($there)));
            throw new Refused(405, 'method');
        }
        throw new Refused(404, 'not_found');
    }
}
