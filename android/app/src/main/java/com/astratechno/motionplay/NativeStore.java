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
 * only added to, each entry chained to the one before (LedgerChain). All work is done by one
 * thread, in the order it was asked for.
 */
final class NativeStore {
    interface Answer {
        /** value: null when there is none; code: why not, when not ok. On the store's thread. */
        void done(boolean ok, String value, String code);
    }

    private static final String TAG = "MotionPlay";
    static final String FILE = "store.db";
    private static final long MOST_FILE_BYTES = 64L * 1024 * 1024;

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Helper helper;

    NativeStore(Context context) {
        helper = new Helper(context.getApplicationContext());
    }

    /** Any thread. op: get, put, del, list or append. */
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
            return c.moveToNext() ? c.getString(0) : null;
        }
    }

    private static void put(SQLiteDatabase db, String ns, String key, String value) {
        ContentValues v = new ContentValues();
        v.put("ns", ns);
        v.put("k", key);
        v.put("v", value);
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
                if (!out.add(c.getString(0), c.getLong(2), null, c.getString(1))) break;
            }
        }
        return out.json();
    }

    private static String listLog(SQLiteDatabase db, String ns, String kind, String after) {
        StoreListing out = new StoreListing();
        long from = number(after);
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

    private long firstWrong(String ns) {
        SQLiteDatabase db = helper.getWritableDatabase();
        LedgerChain.Entry before = null;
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
        private static final int VERSION = 1;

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
            db.execSQL("CREATE TRIGGER ledger_keeps BEFORE DELETE ON ledger"
                    + " BEGIN SELECT RAISE(ABORT, 'only added to'); END");
        }

        @Override
        public void onUpgrade(SQLiteDatabase db, int from, int to) {
            // Version 1 is the first. Later steps only ever add tables and columns.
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
