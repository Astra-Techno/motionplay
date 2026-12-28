<?php
declare(strict_types=1);

namespace Site;

/** Amounts are whole numbers of the smallest unit, so nothing is lost in rounding. */
final class Money
{
    private const SIGNS = ['INR' => '₹', 'USD' => 'US$', 'GBP' => '£', 'EUR' => '€', 'AUD' => 'A$'];
    /** Nothing here costs more, and sums of many still fit. */
    private const MOST = 1_000_000_000_00;

    public static function show(int $n, string $currency): string
    {
        return (self::SIGNS[$currency] ?? "$currency ") . self::digits($n, $currency);
    }

    /** 12,34,567.00 in rupees, 1,234,567.00 elsewhere. */
    public static function digits(int $n, string $currency): string
    {
        $whole = (string) intdiv(abs($n), 100);
        $rest = sprintf('.%02d', abs($n) % 100);
        if ($currency === 'INR' && strlen($whole) > 3) {
            $whole = preg_replace('/\B(?=(\d\d)+$)/', ',', substr($whole, 0, -3)) . ',' . substr($whole, -3);
        } else {
            $whole = number_format((float) $whole);
        }
        return ($n < 0 ? '-' : '') . $whole . $rest;
    }

    /** What a person typed, "1,25,000.50", or a refusal. */
    public static function read(mixed $v, string $what): int
    {
        $v = str_replace([',', ' '], '', Text::line($v));
        if ($v === '') {
            return 0;
        }
        if (!preg_match('/^(\d{1,12})(?:\.(\d{1,2}))?$/', $v, $m)) {
            throw new Refused(422, "$what: write an amount like 25000 or 1250.50.");
        }
        $n = (int) $m[1] * 100 + (int) str_pad($m[2] ?? '', 2, '0');
        return $n <= self::MOST ? $n : throw new Refused(422, "$what: that is too much.");
    }

    /** For a form field. */
    public static function typed(int $n): string
    {
        return $n % 100 === 0 ? (string) intdiv($n, 100) : sprintf('%d.%02d', intdiv($n, 100), $n % 100);
    }
}
