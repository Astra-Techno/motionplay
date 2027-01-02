package com.astratechno.motionplay;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.DatabaseErrorHandler;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteDatabaseCorruptException;
import android.database.sqlite.SQLiteFullException;
import android.database.sqlite.SQLiteOpenHelper;
import android.util.Log;

import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/**
 * Storage that survives a TV box whose plug is pulled: a small database of the app itself. The
 * page's own storage is written some seconds late and can lose them; here an answer comes only
 * after the data is on the disk (write-ahead log, synchronous FULL).
 *
 * Two kinds of names (StoreRules): plain ones hold values by key; those that begin with "log." are
 * only added to, each entry chained to the one before (LedgerChain). Old entries of a log can be
 * pressed together ("pack"): they are read as before, and the chain goes through them. All work is
 * done by one thread, in the order it was asked for.
 */
final class NativeStore {
    interface Answer {
        /** value: null when there is none; code: why not, when not ok. On the store's thread. */
        void done(boolean ok, String value, String code);
    }

    private static final String TAG = "MotionPlay";
    static final String FILE = "store.db";
    /** Years of the busiest studio (docs/commercial-edition/PERFORMANCE_REPORT.md). */
    private static final long MOST_FILE_BYTES = 256L * 1024 * 1024;

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Helper helper;

    NativeStore(Context context) {
        helper = new Helper(context.getApplicationContext());
    }

    /** Any thread. op: get, put, del, list, append, pack or room. */
    void ask(String op, String ns, String key, String value, boolean fromPage, Answer answer) {
        String problem = StoreRules.problem(op, ns, key, value, fromPage);
        if (problem != null) {
            answer.done(false, null, problem);
            return;
        }
        try {
            worker.execute(() -> work(op, ns, key == null ? "" : key, value, answer));
        } catch (RejectedExecutionException e) {
            answer.done(false, null, "closed");
        }
    }

    /** Native code only. The number of the first entry of a log that was tampered with, or 0. */
    void check(String ns, Answer answer) {
        try {
            worker.execute(() -> {
                try {
                    answer.done(true, Long.toString(firstWrong(ns)), null);
                } catch (RuntimeException e) {
                    answer.done(false, null, code(e));
                }
            });
        } catch (RejectedExecutionException e) {
            answer.done(false, null, "closed");
        }
    }

    /** What was asked for before is still done. */
    void release() {
        worker.execute(helper::close);
        worker.shutdown();
    }

    // ---------------------------------------------------------------- the store's thread

    private void work(String op, String ns, String key, String value, Answer answer) {
        String out;
        try {
            SQLiteDatabase db = helper.getWritableDatabase();
            boolean log = StoreRules.isLog(ns);
            switch (op) {
                case "get":
                    out = log ? logEntry(db, ns, key) : get(db, ns, key);
                    break;
                case "put":
                    put(db, ns, key, value);
                    out = null;
                    break;
                case "del":
                    db.delete("kv", "ns=? AND k=?", new String[] {ns, key});
                    out = null;
                    break;
                case "list":
                    out = log ? listLog(db, ns, key, value) : list(db, ns, key, value);
                    break;
                case "pack":
                    out = Integer.toString(pack(db, ns, number(key)));
                    break;
                case "room":
                    out = room(db);
                    break;
                default:
                    out = append(db, ns, key, value);
            }
        } catch (RuntimeException e) {
            Log.w(TAG, "store " + op + " " + ns, e);
            answer.done(false, null, code(e));
            return;
        }
        answer.done(true, out, null);
    }

    private static String code(RuntimeException e) {
        if (e instanceof SQLiteFullException) return "full";
        if (e instanceof SQLiteDatabaseCorruptException) return "broken";
        return "failed";
    }

    private static String get(SQLiteDatabase db, String ns, String key) {
        try (Cursor c = db.rawQuery("SELECT v FROM kv WHERE ns=? AND k=?", new String[] {ns, key})) {
            return c.moveToNext() ? text(c, 0) : null;
        }
    }

    private static String text(Cursor c, int column) {
        return c.getType(column) == Cursor.FIELD_TYPE_BLOB
                ? Pressed.value(c.getBlob(column)) : c.getString(column);
    }

    private static void put(SQLiteDatabase db, String ns, String key, String value) {
        ContentValues v = new ContentValues();
        v.put("ns", ns);
        v.put("k", key);
        byte[] small = Pressed.value(value);
        if (small == null) v.put("v", value);
        else v.put("v", small);
        v.put("at", System.currentTimeMillis());
        db.insertWithOnConflict("kv", null, v, SQLiteDatabase.CONFLICT_REPLACE);
    }

    /** prefix: of the keys; after: the last key of the answer before this one, or null. */
    private static String list(SQLiteDatabase db, String ns, String prefix, String after) {
        StoreListing out = new StoreListing();
        try (Cursor c = db.rawQuery("SELECT k, v, at FROM kv WHERE ns=?1 AND k>?2"
                        + " AND substr(k, 1, length(?3))=?3 ORDER BY k LIMIT "
                        + (StoreRules.MOST_LISTED + 1),
                new String[] {ns, after == null ? "" : after, prefix})) {
            while (c.moveToNext()) {
                if (!out.add(c.getString(0), c.getLong(2), null, text(c, 1))) break;
            }
        }
        return out.json();
    }

    private static String listLog(SQLiteDatabase db, String ns, String kind, String after) {
        StoreListing out = new StoreListing();
        long from = number(after);
        for (Pack p; (p = packAfter(db, ns, from)) != null; from = p.last) {
            for (LedgerChain.Entry e : p.entries()) {
                if (e.n <= from || (!kind.isEmpty() && !e.kind.equals(kind))) continue;
                if (!out.add(Long.toString(e.n), e.at, e.kind, e.value)) return out.json();
            }
        }
        try (Cursor c = db.rawQuery("SELECT n, kind, value, at FROM ledger WHERE ns=?1 AND n>" + from
                        + " AND (?2='' OR kind=?2) ORDER BY n LIMIT " + (StoreRules.MOST_LISTED + 1),
                new String[] {ns, kind})) {
            while (c.moveToNext()) {
                if (!out.add(Long.toString(c.getLong(0)), c.getLong(3), c.getString(1),
                        c.getString(2))) break;
            }
        }
        return out.json();
    }

    private static String logEntry(SQLiteDatabase db, String ns, String n) {
        Pack p = packAfter(db, ns, number(n) - 1);
        if (p != null) {
            return number(n) < p.first ? null : p.entries().get((int) (number(n) - p.first)).value;
        }
        try (Cursor c = db.rawQuery("SELECT value FROM ledger WHERE ns=? AND n=" + number(n),
                new String[] {ns})) {
            return c.moveToNext() ? c.getString(0) : null;
        }
    }

    private static long number(String s) {
        try {
            return s == null ? 0 : Math.max(0, Long.parseLong(s));
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static String append(SQLiteDatabase db, String ns, String kind, String value) {
        db.beginTransaction();
        try {
            LedgerChain.Entry last = null;
            try (Cursor c = db.rawQuery("SELECT n, at, kind, value, prev, hash FROM ledger"
                    + " WHERE ns=? ORDER BY n DESC LIMIT 1", new String[] {ns})) {
                if (c.moveToNext()) last = entry(ns, c);
            }
            LedgerChain.Entry e =
                    LedgerChain.next(last, ns, System.currentTimeMillis(), kind, value);
            ContentValues v = new ContentValues();
            v.put("ns", ns);
            v.put("n", e.n);
            v.put("at", e.at);
            v.put("kind", e.kind);
            v.put("value", e.value);
            v.put("prev", e.prev);
            v.put("hash", e.hash);
            db.insertOrThrow("ledger", null, v);
            db.setTransactionSuccessful();
            return "{\"n\":" + e.n + ",\"at\":" + e.at + ",\"hash\":\"" + e.hash + "\"}";
        } finally {
            db.endTransaction();
        }
    }

    private static LedgerChain.Entry entry(String ns, Cursor c) {
        return new LedgerChain.Entry(ns, c.getLong(0), c.getLong(1), c.getString(2), c.getString(3),
                c.getString(4), c.getString(5));
    }

    /** Entries pressed together, as they lie in the database. */
    private static final class Pack {
        final String ns;
        final long first;
        final long last;
        final String prev;
        final String hash;
        final byte[] data;

        Pack(String ns, Cursor c) {
            this.ns = ns;
            first = c.getLong(0);
            last = c.getLong(1);
            prev = c.getString(2);
            hash = c.getString(3);
            data = c.getBlob(4);
        }

        List<LedgerChain.Entry> entries() {
            return Pressed.entries(data, ns, first, prev);
        }
    }

    /** The first pack that holds something behind this number, or null. */
    private static Pack packAfter(SQLiteDatabase db, String ns, long n) {
        try (Cursor c = db.rawQuery("SELECT first, last, prev, hash, data FROM packed"
                + " WHERE ns=? AND last>" + n + " ORDER BY last LIMIT 1", new String[] {ns})) {
            return c.moveToNext() ? new Pack(ns, c) : null;
        }
    }

    /**
     * Presses the oldest entries together, one pack of them and at most up to number `upTo`, all in
     * one step of the database: a plug pulled meanwhile leaves the log as it was. The newest entry
     * always stays loose, because the next one is chained to it. Answers how many; 0 when there are
     * none, and also when they do not follow from each other: then they stay for `check` to find.
     */
    private static int pack(SQLiteDatabase db, String ns, long upTo) {
        db.beginTransaction();
        try {
            List<LedgerChain.Entry> some = new ArrayList<>();
            int chars = 0;
            try (Cursor c = db.rawQuery("SELECT n, at, kind, value, prev, hash FROM ledger WHERE ns=?1"
                            + " AND n<=" + upTo + " AND n<(SELECT max(n) FROM ledger WHERE ns=?1)"
                            + " ORDER BY n LIMIT " + Pressed.MOST_ENTRIES, new String[] {ns})) {
                while (c.moveToNext() && chars < Pressed.MOST_CHARS) {
                    some.add(entry(ns, c));
                    chars += some.get(some.size() - 1).value.length();
                }
            }
            if (some.isEmpty()) return 0;
            LedgerChain.Entry first = some.get(0);
            LedgerChain.Entry last = some.get(some.size() - 1);
            LedgerChain.Entry before = null;
            try (Cursor c = db.rawQuery("SELECT last, hash FROM packed WHERE ns=?"
                    + " ORDER BY last DESC LIMIT 1", new String[] {ns})) {
                if (c.moveToNext()) {
                    before = new LedgerChain.Entry(ns, c.getLong(0), 0, "", "", "", c.getString(1));
                }
            }
            if (LedgerChain.firstWrong(before, some) != 0) return 0;
            byte[] data = Pressed.entries(some);
            List<LedgerChain.Entry> again = Pressed.entries(data, ns, first.n, first.prev);
            if (again.size() != some.size()
                    || !again.get(again.size() - 1).hash.equals(last.hash)) return 0;
            ContentValues v = new ContentValues();
            v.put("ns", ns);
            v.put("first", first.n);
            v.put("last", last.n);
            v.put("prev", first.prev);
            v.put("hash", last.hash);
            v.put("data", data);
            db.insertOrThrow("packed", null, v);
            int gone = db.delete("ledger", "ns=? AND n<=" + last.n, new String[] {ns});
            if (gone != some.size()) return 0;
            db.setTransactionSuccessful();
            return gone;
        } finally {
            db.endTransaction();
        }
    }

    /** {"used","most"} in bytes. Pages that are free again count as free. */
    private static String room(SQLiteDatabase db) {
        long pages = pragma(db, "page_count") - pragma(db, "freelist_count");
        return "{\"used\":" + pages * db.getPageSize() + ",\"most\":" + db.getMaximumSize() + "}";
    }

    private static long pragma(SQLiteDatabase db, String name) {
        try (Cursor c = db.rawQuery("PRAGMA " + name, null)) {
            return c.moveToNext() ? c.getLong(0) : 0;
        }
    }

    private long firstWrong(String ns) {
        SQLiteDatabase db = helper.getWritableDatabase();
        LedgerChain.Entry before = null;
        for (Pack p; (p = packAfter(db, ns, before == null ? 0 : before.n)) != null; ) {
            long next = before == null ? 1 : before.n + 1;
            List<LedgerChain.Entry> entries = p.entries();
            LedgerChain.Entry last = entries.get(entries.size() - 1);
            if (p.first != next || last.n != p.last || !last.hash.equals(p.hash)
                    || LedgerChain.firstWrong(before, entries) != 0) return next;
            before = last;
        }
        while (true) {
            List<LedgerChain.Entry> some = new ArrayList<>();
            try (Cursor c = db.rawQuery("SELECT n, at, kind, value, prev, hash FROM ledger"
                            + " WHERE ns=? AND n>" + (before == null ? 0 : before.n)
                            + " ORDER BY n LIMIT " + StoreRules.MOST_LISTED, new String[] {ns})) {
                while (c.moveToNext()) some.add(entry(ns, c));
            }
            if (some.isEmpty()) return 0;
            long wrong = LedgerChain.firstWrong(before, some);
            if (wrong != 0) return wrong;
            before = some.get(some.size() - 1);
        }
    }

    // ---------------------------------------------------------------- the file

    private static final class Helper extends SQLiteOpenHelper {
        private static final int VERSION = 2;

        Helper(Context context) {
            super(context, FILE, null, VERSION, new KeepBroken());
            setWriteAheadLoggingEnabled(true);
        }

        @Override
        public void onCreate(SQLiteDatabase db) {
            db.execSQL("CREATE TABLE kv (ns TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL,"
                    + " at INTEGER NOT NULL, PRIMARY KEY (ns, k))");
            db.execSQL("CREATE TABLE ledger (ns TEXT NOT NULL, n INTEGER NOT NULL,"
                    + " at INTEGER NOT NULL, kind TEXT NOT NULL, value TEXT NOT NULL,"
                    + " prev TEXT NOT NULL, hash TEXT NOT NULL, PRIMARY KEY (ns, n))");
            // A mistake in our own code must not change the past either.
            db.execSQL("CREATE TRIGGER ledger_stays BEFORE UPDATE ON ledger"
                    + " BEGIN SELECT RAISE(ABORT, 'only added to'); END");
            addPacks(db);
        }

        private static void addPacks(SQLiteDatabase db) {
            db.execSQL("CREATE TABLE packed (ns TEXT NOT NULL, first INTEGER NOT NULL,"
                    + " last INTEGER NOT NULL, prev TEXT NOT NULL, hash TEXT NOT NULL,"
                    + " data BLOB NOT NULL, PRIMARY KEY (ns, last))");
            db.execSQL("CREATE TRIGGER packed_stays BEFORE UPDATE ON packed"
                    + " BEGIN SELECT RAISE(ABORT, 'only added to'); END");
            db.execSQL("CREATE TRIGGER packed_keeps BEFORE DELETE ON packed"
                    + " BEGIN SELECT RAISE(ABORT, 'only added to'); END");
            // An entry leaves the log only when a pack has it.
            db.execSQL("DROP TRIGGER IF EXISTS ledger_keeps");
            db.execSQL("CREATE TRIGGER ledger_keeps BEFORE DELETE ON ledger"
                    + " WHEN NOT EXISTS (SELECT 1 FROM packed"
                    + " WHERE ns=OLD.ns AND OLD.n BETWEEN first AND last)"
                    + " BEGIN SELECT RAISE(ABORT, 'only added to'); END");
        }

        @Override
        public void onUpgrade(SQLiteDatabase db, int from, int to) {
            // Steps only ever add tables and columns.
            if (from < 2) addPacks(db);
        }

        @Override
        public void onDowngrade(SQLiteDatabase db, int from, int to) {
            // An older app over a newer one: what it does not know stays where it is.
        }

        @Override
        public void onOpen(SQLiteDatabase db) {
            db.execSQL("PRAGMA synchronous=FULL"); // on the disk before the answer
            db.setMaximumSize(MOST_FILE_BYTES);
        }
    }

    /** Android would delete a database it cannot read. This one may hold money: it is put aside. */
    private static final class KeepBroken implements DatabaseErrorHandler {
        @Override
        public void onCorruption(SQLiteDatabase db) {
            String path = db.getPath();
            Log.e(TAG, "the store is broken and is put aside: " + path);
            try {
                db.close();
            } catch (RuntimeException e) {
                Log.w(TAG, "closing it", e);
            }
            String aside = path + ".broken-" + System.currentTimeMillis();
            for (String end : new String[] {"-wal", "-shm", ""}) {
                File f = new File(path + end);
                if (f.exists() && !f.renameTo(new File(aside + end))) Log.w(TAG, "it stays: " + f);
            }
        }
    }
}
