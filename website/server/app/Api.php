<?php
declare(strict_types=1);

namespace Site;

/** The public endpoints under /api/ (website/CONTRACTS.md). */
final class Api
{
    public static function answer(string $path): void
    {
        header_remove('X-Powered-By');
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-store');
        header('Referrer-Policy: no-referrer');
        if (str_starts_with($path, 'v1/')) {
            V1\Router::answer(substr($path, 3));
            return;
        }
        $after = false;
        try {
            $method = Request::method();
            [$status, $body] = match ([$path, $method]) {
                ['enquiries', 'POST'] => self::enquiry($after),
                ['settings', 'GET'] => [200, self::settings()],
                ['app', 'GET'] => [200, AppVersion::now()],
                ['tables', 'POST'] => [200, Deploy::tables()],
                ['top10', 'GET'] => [200, Top10::best($_GET['week'] ?? null, $_GET['how'] ?? null)],
                ['top10', 'POST'] => [200, Top10::enter(Request::json(12000))],
                ['top10/round', 'POST'] => [201, ['token' => Top10::round(Request::json(1000))]],
                default => throw self::none($path),
            };
        } catch (Refused $e) {
            $status = $e->status;
            $body = ['ok' => false, 'error' => $e->getMessage()];
            if ($e->fields !== []) {
                $body['fields'] = $e->fields;
            }
            if ($e->retryAfter > 0) {
                $body['retryAfter'] = $e->retryAfter;
                header('Retry-After: ' . $e->retryAfter);
            }
        } catch (\Throwable $e) {
            Log::error($e);
            $status = 503;
            $body = ['ok' => false, 'error' => 'unavailable'];
        }
        $text = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_INVALID_UTF8_SUBSTITUTE);
        http_response_code($status);
        header('Content-Length: ' . strlen((string) $text));
        echo $text;
        if ($after) {
            After::answer();
        }
    }

    /** With the words of single pages that the owner published (dashboard, Search). They are in no file for the next build. */
    private static function settings(): object
    {
        $out = Settings::forTheWebsite();
        $pages = Seo\Live::pages();
        if ($pages !== []) {
            $out->seo = (array) ($out->seo ?? []) + ['pages' => $pages];
        }
        return $out;
    }

    /** @return array{0:int,1:array<string,mixed>} */
    private static function enquiry(bool &$after): array
    {
        [$status, $reference] = Enquiries::take(Request::json(24000));
        $after = $status === 201;
        return [$status, ['ok' => true, 'reference' => $reference]];
    }

    private static function none(string $path): Refused
    {
        $there = ['enquiries' => 'POST', 'settings' => 'GET', 'app' => 'GET', 'tables' => 'POST', 'top10' => 'GET, POST', 'top10/round' => 'POST'];
        if (isset($there[$path])) {
            header('Allow: ' . $there[$path]);
            return new Refused(405, 'method');
        }
        return new Refused(404, 'not_found');
    }
}
