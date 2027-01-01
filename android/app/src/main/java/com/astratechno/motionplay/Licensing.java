package com.astratechno.motionplay;

import android.content.Context;
import android.util.Log;

import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Puts the licence parts together in the commercial app: this device's key (DeviceKey), what it
 * holds (LicenceStore) in the app's storage, and the renewal of a lease, which waits for a server
 * address. The key and the signatures are worked on by a thread of its own, never the screen's.
 */
final class Licensing {
    interface Answer {
        /** null: taken; else why not. */
        void done(String problem);
    }

    private static final String TAG = "MotionPlay";
    private static final String NS = "licence";
    private static final String KEY = "held";

    private final ScheduledExecutorService worker = Executors.newSingleThreadScheduledExecutor();
    private volatile LicenceStore held;

    /** changed: on any thread, also once when the state is known. */
    Licensing(Context context, NativeStore store, LicenceStore.Listener changed) {
        Context app = context.getApplicationContext();
        worker.execute(() -> {
            try {
                DeviceKey key = new DeviceKey(
                        app.getSharedPreferences("motionplay-device", Context.MODE_PRIVATE));
                LicenceStore s = new LicenceStore(space(store), LinkTime.REAL,
                        BuildConfig.LICENCE_KEYS, BuildConfig.LICENCE_WITHDRAWN, BuildConfig.BUILD,
                        key.code(), changed);
                held = s;
                s.open();
                LicenceRenewal renewal = new LicenceRenewal(s,
                        HttpLicenceServer.at(BuildConfig.LICENCE_SERVER, key, LinkTime.REAL),
                        LinkTime.REAL, Runnable::run);
                worker.scheduleWithFixedDelay(() -> {
                    try {
                        s.tick();
                        renewal.tick();
                    } catch (RuntimeException e) { // one that gets out would end the ticking
                        Log.w(TAG, "licence", e);
                    }
                }, 1, 1, TimeUnit.MINUTES);
            } catch (RuntimeException e) {
                Log.e(TAG, "no licence part", e); // the page then asks for no licence
            }
        });
    }

    private static LicenceStore.Space space(NativeStore store) {
        return new LicenceStore.Space() {
            @Override
            public void read(Got got) {
                store.ask("get", NS, KEY, null, false, (ok, value, code) -> got.got(ok, value));
            }

            @Override
            public void write(String value) {
                store.ask("put", NS, KEY, value, false, (ok, v, code) -> {
                    if (!ok) Log.w(TAG, "the licence could not be kept: " + code);
                });
            }

            @Override
            public void note(String what, String licence) {
                StringBuilder sb = new StringBuilder("{\"licence\":");
                PoseJson.appendString(sb, licence);
                store.ask("append", StoreRules.LOG + NS, what, sb.append('}').toString(), false,
                        (ok, v, code) -> { });
            }
        };
    }

    void use(String text, Answer answer) {
        try {
            worker.execute(() -> {
                LicenceStore s = held;
                answer.done(s == null ? "busy" : s.use(text));
            });
        } catch (RejectedExecutionException e) {
            answer.done("busy"); // the app is closing
        }
    }

    /** Null until it is known. */
    String json(String extra) {
        LicenceStore s = held;
        return s != null && s.isLoaded() ? s.json(extra) : null;
    }

    void release() {
        worker.shutdownNow();
    }
}
