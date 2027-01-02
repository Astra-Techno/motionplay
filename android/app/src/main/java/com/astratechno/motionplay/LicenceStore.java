package com.astratechno.motionplay;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The licences this device holds, and what they allow now. Everything is kept as one value in the
 * app's own storage, in the space "licence", which the page can read but not write. Thread safe;
 * the listener is called on whichever thread brought the news. Pure Java, unit tested.
 *
 * Time: a clock that was turned back does not help, because the highest time ever seen counts. When
 * the clock was once far ahead by mistake, a newly made licence puts that right: its own date is
 * signed.
 */
final class LicenceStore {
    /** One value that stays. */
    interface Space {
        interface Got {
            /** value: null when there is none yet. ok false: it could not be read. */
            void got(boolean ok, String value);
        }

        void read(Got got);

        void write(String value);

        /** For the history, which is only added to. */
        void note(String what, String licence);
    }

    interface Listener {
        void licenceChanged();
    }

    /** More at a time would be a mistake: one that runs and the next one, or two. */
    private static final int MOST = 4;
    private static final long KEEP_TIME_EVERY = 600;
    private static final long CLOCK_BACK = LicenceCheck.DAY;

    private final Space space;
    private final LinkTime time;
    private final String keys;
    private final String device;
    private final long builtAt;
    private final Listener listener;

    private boolean loaded;
    /** False after a read that failed: what is there must not be written over. */
    private boolean mayWrite;
    private final List<Licence> held = new ArrayList<>();
    private Licence.Withdrawn withdrawn;
    private long demoFrom;
    private long highest;
    private long highestKept;
    /** When the newest licence ever taken here was made. */
    private long newest;
    private String lastTold = "";

    /**
     * @param keys      the public keys; empty: licences are not asked for at all
     * @param withdrawn the signed list of withdrawn licences this build came with, or ""
     * @param builtAt   when the app was built, seconds: no clock before that is right
     * @param device    this device's code
     */
    LicenceStore(Space space, LinkTime time, String keys, String withdrawn, long builtAt,
            String device, Listener listener) {
        this.space = space;
        this.time = time;
        this.keys = keys;
        this.device = device;
        this.builtAt = builtAt;
        this.listener = listener;
        this.withdrawn = list(withdrawn);
    }

    boolean isOn() {
        return !keys.isEmpty();
    }

    void open() {
        if (!isOn()) {
            synchronized (this) {
                loaded = true;
            }
            listener.licenceChanged();
            return;
        }
        space.read((ok, value) -> {
            synchronized (this) {
                mayWrite = ok;
                if (ok && value != null) load(value);
                loaded = true;
                if (demoFrom == 0) demoFrom = now();
                see();
                save();
            }
            listener.licenceChanged();
        });
    }

    synchronized boolean isLoaded() {
        return loaded;
    }

    synchronized LicenceCheck check() {
        if (!isOn() || !loaded) return LicenceCheck.off();
        return LicenceCheck.decide(held, demoFrom, now());
    }

    /** Every minute or so: keeps the time, and tells when the state has changed by itself. */
    void tick() {
        boolean changed;
        synchronized (this) {
            if (!isOn() || !loaded) return;
            see();
            if (highest - highestKept >= KEEP_TIME_EVERY) save();
            LicenceCheck c = check();
            String told = c.state + " " + (c.licence == null ? "" : c.licence.number);
            changed = !told.equals(lastTold);
            lastTold = told;
        }
        if (changed) listener.licenceChanged();
    }

    /** Takes a licence or a list of withdrawn ones. Null when it was taken, else why not. */
    String use(String text) {
        if (!isOn()) return "off";
        String problem;
        synchronized (this) {
            if (!loaded) return "busy";
            try {
                problem = Licence.isWithdrawnList(text) ? takeList(text) : take(text);
            } catch (Licence.Refused e) {
                problem = e.code;
            }
        }
        if (problem == null) listener.licenceChanged();
        return problem;
    }

    private String take(String text) throws Licence.Refused {
        Licence l = Licence.read(text, keys, device, numbers());
        for (Licence h : held) {
            if (h.replaces.equals(l.number)) return "replaced";
            if (h.number.equals(l.number) && h.issuedAt > l.issuedAt) return "older";
        }
        long clock = clock();
        boolean fresh = l.issuedAt > newest;
        // Made after everything this device has seen: its signed date is right, the clock was not.
        long now = fresh ? Math.max(clock, l.issuedAt) : now();
        if (l.graceEnd() != 0 && now >= l.graceEnd()) return "over";
        if (fresh) {
            newest = l.issuedAt;
            highest = now;
        }
        for (int i = held.size() - 1; i >= 0; i--) {
            String n = held.get(i).number;
            if (n.equals(l.number) || n.equals(l.replaces)) held.remove(i);
        }
        held.add(l);
        while (held.size() > MOST) held.remove(0);
        save();
        space.note("taken", l.number);
        return null;
    }

    private String takeList(String text) throws Licence.Refused {
        Licence.Withdrawn w = Licence.Withdrawn.read(text, keys);
        if (withdrawn != null && withdrawn.issuedAt > w.issuedAt) return "older";
        withdrawn = w;
        dropWithdrawn();
        save();
        return null;
    }

    private void dropWithdrawn() {
        Set<String> gone = numbers();
        for (int i = held.size() - 1; i >= 0; i--) {
            if (!gone.contains(held.get(i).number)) continue;
            space.note("withdrawn", held.get(i).number);
            held.remove(i);
        }
    }

    private Set<String> numbers() {
        return withdrawn == null ? Collections.emptySet() : withdrawn.numbers;
    }

    private Licence.Withdrawn list(String text) {
        if (text == null || text.isEmpty()) return null;
        try {
            return Licence.Withdrawn.read(text, keys);
        } catch (Licence.Refused e) {
            return null;
        }
    }

    // ---------------------------------------------------------------- time

    /** What the clock says, seconds; one that was never set does not count. */
    private long clock() {
        return Math.max(time.wall() / 1000, builtAt);
    }

    private long now() {
        return Math.max(clock(), highest);
    }

    private void see() {
        highest = Math.max(highest, clock());
    }

    /** The clock stands far before a time this device has already seen. */
    synchronized boolean clockBack() {
        return isOn() && loaded && time.wall() / 1000 + CLOCK_BACK < highest;
    }

    // ---------------------------------------------------------------- keeping

    private void load(String value) {
        Map<String, Object> m = FlatJson.readWithLists(value);
        if (m == null) return;
        demoFrom = number(m, "demoFrom");
        highest = number(m, "highest");
        newest = number(m, "newest");
        Licence.Withdrawn kept = list(m.get("withdrawn") instanceof String
                ? (String) m.get("withdrawn") : "");
        if (kept != null && (withdrawn == null || kept.issuedAt > withdrawn.issuedAt)) {
            withdrawn = kept;
        }
        Object texts = m.get("licences");
        if (texts instanceof List) {
            for (Object t : (List<?>) texts) {
                try {
                    held.add(Licence.read((String) t, keys, device, Collections.emptySet()));
                } catch (Licence.Refused e) {
                    // for another device, or a key this build no longer knows
                }
            }
        }
        dropWithdrawn();
    }

    private static long number(Map<String, Object> m, String name) {
        Object v = m.get(name);
        return v instanceof Long ? (Long) v : 0;
    }

    private void save() {
        highestKept = highest;
        if (!mayWrite) return;
        StringBuilder sb = new StringBuilder("{\"demoFrom\":").append(demoFrom)
                .append(",\"highest\":").append(highest).append(",\"newest\":").append(newest)
                .append(",\"withdrawn\":");
        PoseJson.appendString(sb, withdrawn == null ? "" : withdrawn.text);
        List<String> texts = new ArrayList<>();
        for (Licence l : held) texts.add(l.text);
        sb.append(",\"licences\":");
        appendWords(sb, texts);
        space.write(sb.append('}').toString());
    }

    // ---------------------------------------------------------------- for the page

    /** {"t":"licence",...}; times are ms. extra: more fields, beginning with a comma, or "". */
    synchronized String json(String extra) {
        LicenceCheck c = check();
        StringBuilder sb = new StringBuilder("{\"t\":\"licence\",\"state\":\"").append(c.state)
                .append("\",\"code\":");
        PoseJson.appendString(sb, device);
        if (c.until != 0) sb.append(",\"until\":").append(c.until * 1000);
        Licence l = c.licence;
        if (l != null) {
            sb.append(",\"number\":");
            PoseJson.appendString(sb, l.number);
            sb.append(",\"kind\":\"").append(l.kind).append("\",\"holder\":");
            PoseJson.appendString(sb, l.holder);
            sb.append(",\"stations\":").append(l.stations).append(",\"features\":");
            appendWords(sb, l.features);
            if (l.games != null) {
                sb.append(",\"games\":");
                appendWords(sb, l.games);
            }
        }
        if (c.next != null) {
            sb.append(",\"next\":{\"number\":");
            PoseJson.appendString(sb, c.next.number);
            sb.append(",\"from\":").append(c.next.notBefore * 1000).append('}');
        }
        if (clockBack()) sb.append(",\"clockBack\":true");
        return sb.append(extra).append('}').toString();
    }

    private static void appendWords(StringBuilder sb, List<String> words) {
        sb.append('[');
        for (int i = 0; i < words.size(); i++) {
            if (i > 0) sb.append(',');
            PoseJson.appendString(sb, words.get(i));
        }
        sb.append(']');
    }

    /** The licence a server would be asked to renew, and since when it is due; or null. */
    synchronized Licence leaseDue() {
        if (!isOn() || !loaded) return null;
        LicenceCheck c = check();
        Licence l = c.licence;
        if (l == null || l.leaseUntil == 0) return null;
        long early = Math.max(3 * LicenceCheck.DAY, (l.leaseUntil - l.issuedAt) / 2);
        return now() >= l.leaseUntil - early ? l : null;
    }
}
