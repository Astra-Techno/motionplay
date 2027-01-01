package com.astratechno.motionplay;

import java.util.List;

/**
 * What the licences of this device are worth at a given time. The states are the ones of the desk
 * (StationView in packages/game-kit/src/venue/types.ts):
 *
 * off: no keys in this build, nothing is asked for. demo: the first days, or a demo licence.
 * ok. grace: run out, but it still works; only the staff is told. ended: no new paid sessions.
 *
 * It only says; it stops nothing. Pure Java; licenceCheck.ts decides the same way.
 */
final class LicenceCheck {
    static final long DAY = 86_400;
    static final int DEMO_DAYS = 14;

    final String state;
    /** The licence this is about; null without one. */
    final Licence licence;
    /** When the state's good time ends or ended, seconds; 0: never. */
    final long until;
    /** One that begins later, or null. */
    final Licence next;

    private LicenceCheck(String state, Licence licence, long until, Licence next) {
        this.state = state;
        this.licence = licence;
        this.until = until;
        this.next = next;
    }

    static LicenceCheck off() {
        return new LicenceCheck("off", null, 0, null);
    }

    /**
     * @param held     licences that were read and fit this device
     * @param demoFrom when the built-in demo began, seconds
     * @param now      seconds; the highest time this device has seen
     */
    static LicenceCheck decide(List<Licence> held, long demoFrom, long now) {
        Licence best = null;
        Licence next = null;
        int bestRank = -1;
        for (Licence l : held) {
            if (now < l.notBefore) {
                if (next == null || l.notBefore < next.notBefore) next = l;
                continue;
            }
            int rank = l.end() == 0 || now < l.end() ? 2 : now < l.graceEnd() ? 1 : 0;
            if (rank > bestRank || (rank == bestRank && later(l, best))) {
                best = l;
                bestRank = rank;
            }
        }
        if (bestRank == 2) {
            return new LicenceCheck(best.kind.equals("demo") ? "demo" : "ok", best, best.end(), next);
        }
        if (bestRank == 1) return new LicenceCheck("grace", best, best.graceEnd(), next);
        long demoEnd = demoFrom + DEMO_DAYS * DAY;
        if (now < demoEnd) return new LicenceCheck("demo", null, demoEnd, next);
        return new LicenceCheck("ended", best, best == null ? demoEnd : best.graceEnd(), next);
    }

    private static boolean later(Licence a, Licence b) {
        if (a.end() == 0 || b.end() == 0) return a.end() == 0 && b.end() != 0;
        return a.end() > b.end();
    }
}
