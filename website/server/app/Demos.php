<?php
declare(strict_types=1);

namespace Site;

/** Demonstrations: planned for an enquiry, done, and what came of them. */
final class Demos
{
    /** @param array<string,mixed> $user @return array<string,mixed> */
    public static function find(int $id, array $user, bool $lock = false): array
    {
        [$where, $values] = Leads::mine($user);
        return Db::row(
            "SELECT d.*, e.reference, e.name AS customer, e.company, e.stage, e.phone, e.email, e.follow_up_on, u.name AS person
             FROM demos d JOIN enquiries e ON e.id = d.enquiry_id LEFT JOIN users u ON u.id = d.user_id
             WHERE d.id = ? AND $where" . ($lock ? ' FOR UPDATE' : ''),
            [$id, ...$values],
        ) ?? throw new Refused(404, 'There is no such demo, or the enquiry is not given to you.');
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in */
    public static function add(int $enquiry, array $user, array $in): void
    {
        $row = self::read($in, $user);
        Db::together(static function () use ($enquiry, $user, $row): void {
            $lead = Leads::find($enquiry, $user, true);
            if (!in_array($lead['stage'], Labels::OPEN, true)) {
                throw new Refused(422, 'This enquiry is closed. Change its stage first.');
            }
            Db::insert('demos', $row + ['enquiry_id' => $enquiry, 'outcome' => '', 'created_at' => Db::now(), 'updated_at' => Db::now()]);
            Leads::note($enquiry, (int) $user['id'], 'demo', 'Demo planned for ' . Settings::time($row['starts_at'], 'j M Y, H:i')
                . ', ' . lcfirst(Labels::demoHow($row['how'])));
            Leads::atLeast($lead, $user, 'demo');
        });
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in @return int the enquiry */
    public static function save(int $id, array $user, array $in): int
    {
        $row = self::read($in, $user);
        $state = Text::line($in['state'] ?? '');
        $outcome = Text::lines($in['outcome'] ?? '');
        if (!isset(Labels::DEMO_STATES[$state])) {
            throw new Refused(422, 'Choose how it went.');
        }
        if ($state === 'done' && $outcome === '') {
            throw new Refused(422, 'Write in a few words what came out of it.');
        }
        if (mb_strlen($outcome) > 3000) {
            throw new Refused(422, 'What came out of it can have 3000 letters.');
        }
        $next = Text::line($in['next'] ?? '');
        $day = $next === '' ? null : (Leads::day($next) ?? throw new Refused(422, 'The follow-up is no date.'));
        return Db::together(static function () use ($id, $user, $row, $state, $outcome, $day): int {
            $demo = self::find($id, $user, true);
            $lead = Leads::find((int) $demo['enquiry_id'], $user, true);
            Db::update('demos', $id, $row + ['state' => $state, 'outcome' => $outcome, 'updated_at' => Db::now()]);
            $said = [];
            if ($row['starts_at'] !== $demo['starts_at']) {
                $said[] = 'Demo moved to ' . Settings::time($row['starts_at'], 'j M Y, H:i');
            }
            if ($state !== $demo['state'] || $outcome !== $demo['outcome']) {
                $said[] = 'Demo of ' . Settings::time($row['starts_at'], 'j M Y') . ': ' . lcfirst(Labels::demoState($state))
                    . ($outcome !== '' ? ". $outcome" : '');
            }
            if ($said !== []) {
                Leads::note((int) $lead['id'], (int) $user['id'], 'demo', implode("\n", $said));
            }
            if ($day !== null && in_array($lead['stage'], Labels::OPEN, true)) {
                Leads::followUp($lead, $user, $day);
            }
            return (int) $lead['id'];
        });
    }

    /** @param array<string,mixed> $in @param array<string,mixed> $user @return array<string,mixed> */
    private static function read(array $in, array $user): array
    {
        $day = Leads::day($in['day'] ?? null) ?? throw new Refused(422, 'Choose the day of the demo.');
        $time = Text::line($in['time'] ?? '');
        if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $time)) {
            throw new Refused(422, 'Choose the time of the demo.');
        }
        $minutes = (int) Text::line($in['minutes'] ?? '');
        if ($minutes < 10 || $minutes > 600) {
            throw new Refused(422, 'The demo lasts 10 to 600 minutes.');
        }
        $how = Text::line($in['how'] ?? '');
        if (!isset(Labels::DEMO_HOW[$how])) {
            throw new Refused(422, 'Choose where the demo is.');
        }
        $place = Text::line($in['place'] ?? '');
        if (mb_strlen($place) > 200) {
            throw new Refused(422, 'The place can have 200 letters.');
        }
        $person = Text::line($in['person'] ?? '') === '' ? (int) $user['id'] : (int) Text::line($in['person']);
        if (Db::value('SELECT 1 FROM users WHERE id = ? AND active = 1', [$person]) === null) {
            throw new Refused(422, 'Choose who does the demo.');
        }
        return [
            'starts_at' => (new \DateTimeImmutable("$day $time", Settings::zone()))->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s'),
            'minutes' => $minutes, 'how' => $how, 'place' => $place, 'user_id' => $person,
        ];
    }
}
