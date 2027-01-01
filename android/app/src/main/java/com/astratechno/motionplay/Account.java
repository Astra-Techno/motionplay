package com.astratechno.motionplay;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.hardware.display.DeviceProductInfo;
import android.hardware.display.DisplayManager;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Process;
import android.provider.Settings;
import android.util.Log;
import android.view.Display;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Iterator;
import java.util.List;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * Accounts, the app's part: the page asks (AccountAsk), this asks the server and keeps the tokens
 * where no page can read them. Guests and every game work without it.
 *
 * Without an address in config/accounts.json accounts are off: the page is told so when it asks, and
 * nothing else here ever runs, not even a file is read.
 *
 * It only does something when the page asks: no timer, no look in the background. One thread of low
 * priority does the work, one question after the other, and ends when there is nothing to do. The
 * session belongs to the whole app and not to this screen: two at once would exchange the same token
 * twice. Everything else here belongs to the main thread.
 */
final class Account {
    /** One loaded page. An answer goes to the page that asked, also when another is there by then. */
    interface Page {
        void send(String json);
    }

    private interface Work {
        List<String> run();
    }

    private static final class Job {
        final Object who;
        final Page page;
        final int id;
        final boolean onlyReads;
        final AccountStop stop = new AccountStop();
        /** While Google's sheet is open. */
        CancellationSignal sheet;
        boolean google;

        Job(Object who, Page page, int id, boolean onlyReads) {
            this.who = who;
            this.page = page;
            this.id = id;
            this.onlyReads = onlyReads;
        }
    }

    private static final String TAG = "MotionPlay";
    private static final String ADDRESS = AccountConfig.address(BuildConfig.ACCOUNTS_API);
    private static final String GOOGLE = AccountConfig.googleClient(BuildConfig.GOOGLE_WEB_CLIENT_ID);
    private static final String VERSION = AccountConfig.version(BuildConfig.VERSION_NAME);

    // For the whole app, made at the page's first question.
    private static AccountSession session;
    private static ThreadPoolExecutor worker;

    private final Activity activity;
    private final Handler main;
    private final List<Job> jobs = new ArrayList<>();
    private boolean released;
    private String lang;
    // What this device is, looked up once.
    private String kind;
    private String name;
    private String os;

    Account(Activity activity, Handler main) {
        this.activity = activity;
        this.main = main;
    }

    /** A message of the page. `who` stands for that one loaded page. */
    void ask(String message, Object who, Page page) {
        AccountAsk a = AccountAsk.parse(message);
        if (a == null || released) return;
        if (ADDRESS.isEmpty()) {
            if ("hello".equals(a.what)) page.send(AccountJson.OFF);
            else if (!"cancel".equals(a.what)) page.send(AccountJson.problem(a.id, "failed"));
            return;
        }
        if (a.lang != null) lang = a.lang;
        begin();
        switch (a.what) {
            case "hello":
                hello(who, page);
                break;
            case "call":
                call(a, who, page);
                break;
            case "google":
                google(a, who, page);
                break;
            case "cancel":
                for (Job j : new ArrayList<>(jobs)) {
                    if (j.id == a.id && j.who.equals(who) && stop(j)) {
                        page.send(AccountJson.problem(j.id, "cancelled"));
                    }
                }
                break;
            default:
                break;
        }
    }

    /** The screen closes. A sign-in or a sign-out on its way is still finished, for the next one. */
    void release() {
        released = true;
        for (Job j : jobs) leave(j);
        jobs.clear();
    }

    // ---------------------------------------------------------------- the four questions

    private void hello(Object who, Page page) {
        // Another page than before: nobody reads what the old one asked for.
        boolean unfinished = false;
        for (Iterator<Job> i = jobs.iterator(); i.hasNext(); ) {
            Job j = i.next();
            if (j.who.equals(who)) continue;
            i.remove();
            leave(j);
            unfinished |= !j.stop.stopped();
        }
        // At once when it is known: this page may not wait behind a slow question. But a sign-in of
        // the page before counts first.
        if (!session.install().isEmpty() && !unfinished) {
            page.send(ready());
            return;
        }
        AccountSession s = session;
        onWorker(() -> {
            s.load();
            main.post(() -> {
                if (!released) page.send(ready());
            });
        });
    }

    private void call(AccountAsk a, Object who, Page page) {
        Job j = new Job(who, page, a.id, a.onlyReads());
        String in = lang();
        AccountSession s = session;
        work(j, () -> s.call(a, in, j.stop), in);
        if ("POST".equals(a.method) && "/auth/logout".equals(a.path) && googleHere()) {
            GoogleSignIn.forget(activity.getApplicationContext(), main);
        }
    }

    private void google(AccountAsk a, Object who, Page page) {
        if (!googleHere()) {
            page.send(AccountJson.problem(a.id, "no_google"));
            return;
        }
        // One sheet at a time: a second press counts, the first is over.
        for (Job old : new ArrayList<>(jobs)) {
            if (old.google && stop(old)) old.page.send(AccountJson.problem(old.id, "cancelled"));
        }
        Job j = new Job(who, page, a.id, false);
        j.google = true;
        jobs.add(j);
        String in = lang();
        AccountSession s = session;
        onWorker(() -> {
            AccountSession.Google g = s.googleStart(j.id, in, j.stop);
            main.post(() -> {
                if (!jobs.contains(j)) return;
                if (g.nonce == null) tell(j, g.instead);
                else sheet(j, g.nonce, in);
            });
        });
    }

    private void sheet(Job j, String nonce, String in) {
        j.sheet = new CancellationSignal();
        GoogleSignIn.ask(activity, main, GOOGLE, nonce, j.sheet, (token, problem) -> {
            j.sheet = null;
            if (!jobs.contains(j)) return;
            if (token == null) {
                tell(j, Collections.singletonList(AccountJson.problem(j.id, problem)));
                return;
            }
            String device = AccountJson.device(null, name, os);
            AccountSession s = session;
            work(j, () -> s.googleFinish(j.id, token, device, in, j.stop), in);
        });
    }

    // ---------------------------------------------------------------- helpers

    private void work(Job j, Work what, String in) {
        if (!jobs.contains(j)) jobs.add(j);
        AccountSession s = session;
        onWorker(() -> {
            List<String> out;
            try {
                out = what.run();
            } catch (RuntimeException e) {
                Log.w(TAG, "an account question failed: " + e.getClass().getSimpleName());
                out = Collections.singletonList(AccountJson.problem(j.id, "failed"));
            }
            List<String> messages = out;
            main.post(() -> tell(j, messages));
            s.settleUp(in);
        });
    }

    /** A mistake in here must never close a game. */
    private static void onWorker(Runnable r) {
        worker.execute(() -> {
            try {
                r.run();
            } catch (RuntimeException e) {
                Log.w(TAG, "the account worker stumbled: " + e.getClass().getSimpleName());
            }
        });
    }

    /** Only while the question is open: a page that left, or took it back, hears nothing. */
    private void tell(Job j, List<String> messages) {
        if (!jobs.remove(j) || released) return;
        for (String m : messages) j.page.send(m);
    }

    /** False when its answer was quicker; then that one still comes. */
    private boolean stop(Job j) {
        if (!j.stop.stop()) return false;
        jobs.remove(j);
        if (j.sheet != null) j.sheet.cancel();
        return true;
    }

    /** The page is gone. What only reads is stopped; what changes something is finished. */
    private static void leave(Job j) {
        if (j.onlyReads || j.sheet != null) j.stop.stop();
        if (j.sheet != null) j.sheet.cancel();
    }

    private void begin() {
        if (kind == null) lookAtDevice();
        if (session != null) return;
        worker = new ThreadPoolExecutor(1, 1, 30, TimeUnit.SECONDS, new LinkedBlockingQueue<>(),
                r -> new Thread(() -> {
                    Process.setThreadPriority(Process.THREAD_PRIORITY_BACKGROUND);
                    r.run();
                }, "account"));
        worker.allowCoreThreadTimeOut(true);
        session = new AccountSession(new AccountHttp(ADDRESS, VERSION, kind),
                new TokenVault(activity), System::currentTimeMillis);
    }

    private String ready() {
        return AccountJson.ready(true, googleHere(), session.signedIn(), session.install(),
                kind, name, os, VERSION, session.remembers());
    }

    private boolean googleHere() {
        return !GOOGLE.isEmpty() && DeviceKind.google(kind.startsWith("android-tv"),
                Build.VERSION.SDK_INT, GoogleSignIn.services(activity));
    }

    /** en or ta, for the server's own words: the page's language, until then the device's. */
    private String lang() {
        if (lang != null) return lang;
        return "ta".equals(activity.getResources().getConfiguration().getLocales().get(0)
                .getLanguage()) ? "ta" : "en";
    }

    private void lookAtDevice() {
        PackageManager pm = activity.getPackageManager();
        UiModeManager mode = activity.getSystemService(UiModeManager.class);
        boolean tv = pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK) || mode != null
                && mode.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION;
        boolean touch = pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN);
        boolean big = tv || !touch;
        kind = DeviceKind.of(tv, touch, big ? screen() : DeviceKind.Screen.UNKNOWN, big && speaker(),
                activity.getResources().getConfiguration().smallestScreenWidthDp);
        String given = null;
        try {
            given = Settings.Global.getString(activity.getContentResolver(),
                    Settings.Global.DEVICE_NAME);
        } catch (RuntimeException e) {
            // not on every device
        }
        name = DeviceKind.name(given, Build.MANUFACTURER, Build.MODEL);
        os = DeviceKind.os(Build.VERSION.RELEASE);
    }

    private DeviceKind.Screen screen() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return DeviceKind.Screen.UNKNOWN;
        try {
            Display d = activity.getSystemService(DisplayManager.class)
                    .getDisplay(Display.DEFAULT_DISPLAY);
            DeviceProductInfo info = d == null ? null : d.getDeviceProductInfo();
            if (info == null) return DeviceKind.Screen.UNKNOWN;
            switch (info.getConnectionToSinkType()) {
                case DeviceProductInfo.CONNECTION_TO_SINK_BUILT_IN:
                    return DeviceKind.Screen.OWN;
                case DeviceProductInfo.CONNECTION_TO_SINK_DIRECT:
                case DeviceProductInfo.CONNECTION_TO_SINK_TRANSITIVE:
                    return DeviceKind.Screen.CABLE;
                default:
                    return DeviceKind.Screen.UNKNOWN;
            }
        } catch (RuntimeException e) {
            return DeviceKind.Screen.UNKNOWN;
        }
    }

    private boolean speaker() {
        AudioManager audio = activity.getSystemService(AudioManager.class);
        if (audio == null) return false;
        for (AudioDeviceInfo d : audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) return true;
        }
        return false;
    }
}
