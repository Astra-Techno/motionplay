<?php
declare(strict_types=1);

namespace Site;

/** Quotations. A sent one is not changed any more: the customer holds the same paper. */
final class Quotes
{
    private const MOST_ITEMS = 40;

    /** @param array<string,mixed> $user @return array<string,mixed> with items and sums */
    public static function find(int $id, array $user, bool $lock = false): array
    {
        [$where, $values] = Leads::mine($user);
        $quote = Db::row(
            "SELECT q.*, e.reference, e.name AS customer, e.company, e.email, e.stage, u.name AS person
             FROM quotes q JOIN enquiries e ON e.id = q.enquiry_id LEFT JOIN users u ON u.id = q.user_id
             WHERE q.id = ? AND $where" . ($lock ? ' FOR UPDATE' : ''),
            [$id, ...$values],
        ) ?? throw new Refused(404, 'There is no such quotation, or the enquiry is not given to you.');
        $quote['items'] = Db::rows('SELECT * FROM quote_items WHERE quote_id = ? ORDER BY position', [$id]);
        return $quote + ['sums' => self::sums($quote)];
    }

    /** Optional items are shown, but not part of the sum. @param array<string,mixed> $q @return array<string,int> */
    public static function sums(array $q): array
    {
        $net = 0;
        foreach ($q['items'] as $item) {
            if (!$item['optional']) {
                $net += self::line($item);
            }
        }
        $discount = min($net, (int) $q['discount']);
        $tax = self::share($net - $discount, (int) $q['tax_rate']);
        return ['net' => $net, 'discount' => $discount, 'tax' => $tax, 'total' => $net - $discount + $tax];
    }

    /** Quantity (two decimals) times price, in whole numbers. @param array<string,mixed> $item */
    public static function line(array $item): int
    {
        return self::share((int) $item['price'], (int) round(10000 * (float) $item['quantity']) );
    }

    /** `n` times `rate` ten-thousandths, rounded as on paper. */
    private static function share(int $n, int $rate): int
    {
        // Whole ten-thousandths first: a large price times a large quantity stays exact.
        return intdiv($n, 10000) * $rate + intdiv(($n % 10000) * $rate + 5000, 10000);
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in */
    public static function add(int $enquiry, array $user, array $in): int
    {
        $currency = Text::line($in['currency'] ?? '') ?: (Settings::get('currency') ?: 'INR');
        if (!in_array($currency, Contract::list('currencies'), true)) {
            throw new Refused(422, 'Choose a currency.');
        }
        return Db::together(static function () use ($enquiry, $user, $currency): int {
            $lead = Leads::find($enquiry, $user, true);
            $year = Settings::time(Db::now(), 'Y');
            Db::run(
                "INSERT INTO counts (name, day, hits) VALUES ('quote', ?, 1) ON DUPLICATE KEY UPDATE hits = LAST_INSERT_ID(hits + 1)",
                ["$year-01-01"],
            );
            $n = max(1, (int) Db::pdo()->lastInsertId());
            $id = Db::insert('quotes', [
                'number' => sprintf('%s-%s-%04d', Settings::get('quotes.prefix'), $year, $n),
                'enquiry_id' => $enquiry, 'user_id' => $user['id'], 'currency' => $currency,
                'bill_to' => implode("\n", array_filter([$lead['company'], $lead['name'],
                    implode(', ', array_filter([$lead['city'], $lead['region'], Labels::country($lead['country'])]))])),
                'tax_name' => Settings::get('quotes.taxName'), 'tax_rate' => Settings::get('quotes.taxRate'),
                'valid_until' => Settings::today((int) Settings::get('quotes.days')),
                'notes' => '', 'terms' => Settings::get('quotes.terms'),
                'created_at' => Db::now(), 'updated_at' => Db::now(),
            ]);
            Leads::note($enquiry, (int) $user['id'], 'quote', 'Quotation ' . Db::value('SELECT number FROM quotes WHERE id = ?', [$id]) . ' started');
            return $id;
        });
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in */
    public static function save(int $id, array $user, array $in): void
    {
        $billTo = Text::lines($in['bill_to'] ?? '');
        $notes = Text::lines($in['notes'] ?? '');
        $terms = Text::lines($in['terms'] ?? '');
        $tax = Text::line($in['tax_name'] ?? '');
        $rate = strtr(Text::line($in['tax_rate'] ?? ''), ',', '.');
        if ($billTo === '' || mb_strlen($billTo) > 500) {
            throw new Refused(422, 'Write who the quotation is for, in at most 500 letters.');
        }
        if (mb_strlen($notes) > 2000 || mb_strlen($terms) > 3000 || mb_strlen($tax) > 30) {
            throw new Refused(422, 'The note can have 2000 letters, the terms 3000 and the name of the tax 30.');
        }
        if (!preg_match('/^(\d{1,2}(\.\d{1,2})?)?$/', $rate)) {
            throw new Refused(422, 'Write the tax in percent, like 18.');
        }
        $day = Leads::day($in['valid_until'] ?? null) ?? throw new Refused(422, 'Choose until when it is valid.');
        $items = self::items($in);
        $row = [
            'bill_to' => $billTo, 'notes' => $notes, 'terms' => $terms, 'tax_name' => $tax,
            'tax_rate' => (int) round(100 * (float) $rate), 'valid_until' => $day,
            'discount' => Money::read($in['discount'] ?? '', 'Discount'), 'updated_at' => Db::now(),
        ];
        Db::together(static function () use ($id, $user, $row, $items): void {
            $quote = self::find($id, $user, true);
            if ($quote['state'] !== 'draft') {
                throw new Refused(422, 'This quotation was sent already. Start a new one for changes.');
            }
            $sums = self::sums(['items' => $items] + $row);
            if ($row['discount'] > $sums['net']) {
                throw new Refused(422, 'The discount is larger than the sum.');
            }
            Db::update('quotes', $id, $row);
            Db::run('DELETE FROM quote_items WHERE quote_id = ?', [$id]);
            foreach ($items as $n => $item) {
                Db::insert('quote_items', $item + ['quote_id' => $id, 'position' => $n]);
            }
        });
    }

    /** @param array<string,mixed> $in @return list<array<string,mixed>> */
    private static function items(array $in): array
    {
        $part = static fn(string $k): array => is_array($in[$k] ?? null) ? $in[$k] : [];
        [$kinds, $words, $quantities, $prices, $optional] = [$part('kind'), $part('words'), $part('quantity'), $part('price'), $part('optional')];
        $out = [];
        foreach ($words as $i => $raw) {
            $w = Text::line($raw);
            if ($w === '' && Text::line($prices[$i] ?? '') === '') {
                continue;
            }
            $n = count($out) + 1;
            if ($w === '' || mb_strlen($w) > 300) {
                throw new Refused(422, "Line $n: write what it is, in at most 300 letters.");
            }
            $q = strtr(Text::line($quantities[$i] ?? '1'), ',', '.');
            if (!preg_match('/^\d{1,5}(\.\d{1,2})?$/', $q) || (float) $q <= 0) {
                throw new Refused(422, "Line $n: write how many.");
            }
            if (!isset(Labels::ITEM_KINDS[$kinds[$i] ?? ''])) {
                throw new Refused(422, "Line $n: choose what kind it is.");
            }
            $out[] = [
                'kind' => $kinds[$i], 'words' => $w, 'quantity' => $q, 'price' => Money::read($prices[$i] ?? '', "Line $n"),
                'optional' => (int) (($optional[$i] ?? '') === '1'),
            ];
        }
        return count($out) <= self::MOST_ITEMS ? $out : throw new Refused(422, 'At most ' . self::MOST_ITEMS . ' lines.');
    }

    /** @param array<string,mixed> $user */
    public static function state(int $id, array $user, string $state): void
    {
        $ways = ['draft' => ['sent'], 'sent' => ['accepted', 'declined'], 'accepted' => [], 'declined' => []];
        Db::together(static function () use ($id, $user, $state, $ways): void {
            $quote = self::find($id, $user, true);
            if (!in_array($state, $ways[$quote['state']], true)) {
                throw new Refused(422, 'That is not possible for a quotation that is ' . lcfirst(Labels::quoteState($quote['state'])) . '.');
            }
            if ($state === 'sent' && $quote['sums']['net'] === 0) {
                throw new Refused(422, 'Write at least one line with a price first, and save.');
            }
            Db::update('quotes', $id, ['state' => $state, 'updated_at' => Db::now()]
                + ($state === 'sent' ? ['brand' => mb_substr(Settings::brand(), 0, 60), 'seller' => Settings::get('quotes.seller')] : []));
            $lead = Leads::find((int) $quote['enquiry_id'], $user, true);
            Leads::note((int) $lead['id'], (int) $user['id'], 'quote', "Quotation {$quote['number']} " . lcfirst(Labels::quoteState($state))
                . ': ' . Money::show($quote['sums']['total'], $quote['currency']));
            if ($state === 'sent') {
                Leads::atLeast($lead, $user, 'quoted');
            }
        });
    }
}
