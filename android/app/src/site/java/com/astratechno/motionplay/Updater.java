package com.astratechno.motionplay;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.IOException;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The Update button: looks on our website for a newer main app, downloads it when
 * the player says so, and hands it to Android's own installer, which asks once more. The page only
 * says "look", "get", "install" and "stop": it can never say from where. An app that is not this
 * app, or is signed with another key, is thrown away.
 *
 * Without internet nothing here gets in the way: every game is inside the app. All state belongs to
 * the main thread; the network and the file checks run on the worker.
 */
final class Updater {
    interface Sink {
        void send(String json);
    }

    private static final String TAG = "MoveNWow";
    private static final String PREFS = "motionplay-update";
    private static final String KNOWN = "known";
    private static final String ALLOW_ASKED = "allowAsked";
    /** The menu asks each time it opens; the internet is asked this often at most. */
    private static final long LOOK_EVERY_MS = 10 * 60_000;
    /** Coming back from Android's settings later than this is no longer part of an update. */
    private static final long ALLOW_WAIT_MS = 10 * 60_000;
    private static final long TELL_EVERY_MS = 250;
    private static final int READ_MS = 20_000;
    private static final String APK = "application/vnd.android.package-archive";

    /**
     * Our own website. Apps up to 1.4 look on the release page, which main's build also fills. Of the
     * sold app: how its pages begin; the channel follows.
     */
    private static final String PAGE = BuildConfig.UPDATE_PAGE;
    /**
     * The sold app believes only signed news (UpdateNews). Its public keys come with the build;
     * without them, as long as the owner has made none, it has no updates of its own.
     */
    private static final boolean SIGNED =
            BuildConfig.COMMERCIAL && !BuildConfig.UPDATE_KEYS.isEmpty();
    private static final String CHANNEL = "channel";
    private static final String HIGHEST = "highestVersion";
    private static final String NEWEST = "newestNews";
    private static final String KNOWN_VERSION = "knownVersion";
    private static final String KNOWN_URL = "knownUrl";

    private final Activity activity;
    private final Handler main;
    private final Sink sink;
    private final SharedPreferences prefs;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final File folder;
    private final boolean on = !PAGE.isEmpty();
    private final boolean test = !BuildConfig.MAIN_BUILD;

    /** none, looking, getting, checking, ready, allow, installer. */
    private String state = "none";
    private String problem;
    private UpdateInfo known;
    private long lookedAt = -LOOK_EVERY_MS;
    private long done;
    private UpdateDownload job;
    private boolean released;
    private boolean turned;

    Updater(Activity activity, Handler main, Sink sink) {
        this.activity = activity;
        this.main = main;
        this.sink = sink;
        prefs = activity.getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
        folder = new File(activity.getCacheDir(), "updates");
        // What the last look found: also there without internet, or after Android stopped the app
        // while the player was in its settings.
        known = UpdateInfo.parse(prefs.getString(KNOWN, null));
        if (known != null && !offered(known)) {
            known = null;
            prefs.edit().remove(KNOWN).apply();
        }
        if (known != null && apk(known).length() == known.size) state = "ready";
        UpdateInfo keep = known;
        if (on) worker.execute(() -> sweep(keep));
    }

    /** What the page asks for. `playing`: a game is using the camera, so nothing may start. */
    void ask(String what, boolean playing) {
        if (!on) {
            sink.send("{\"t\":\"update\",\"state\":\"off\"}");
            return;
        }
        switch (what) {
            case "look":
                if (!playing && SystemClock.elapsedRealtime() - lookedAt >= LOOK_EVERY_MS) look(null);
                break;
            case "lookNow":
                look(null);
                break;
            case "get":
                if (!playing) get();
                break;
            case "install":
                if (!playing) install();
                break;
            case "allow":
                askAndroid();
                break;
            case "stop":
                pause();
                break;
            case "beta": // a device of ours that tries the next version first, or no longer
            case "stable":
                if (SIGNED && !busy() && !what.equals(channel())) {
                    prefs.edit().putString(CHANNEL, what).apply();
                    look(null);
                }
                break;
            default:
                break;
        }
        tell();
    }

    /** A game starts, or this phone becomes a TV's camera: the Wi-Fi is needed for the moves. */
    void pause() {
        if (job != null) job.stop();
    }

    /** The app is in front again: from Android's settings, or from its installer. */
    void resumed(boolean playing) {
        if (!on) return;
        if (turned) {
            turned = false;
            activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        }
        long asked = prefs.getLong(ALLOW_ASKED, 0);
        if (asked != 0) {
            prefs.edit().remove(ALLOW_ASKED).apply();
            long ago = System.currentTimeMillis() - asked;
            if (ago >= 0 && ago < ALLOW_WAIT_MS && !playing && "ready".equals(ready())) {
                if (mayInstall()) install();
                else state = "allow";
            }
        } else if ("installer".equals(state)) {
            // Still here, so the new app was not installed: said no, or Android refused.
            state = ready();
            problem = "notInstalled";
        }
        tell();
    }

    void release() {
        released = true;
        pause();
        worker.shutdown();
    }

    // ---------------------------------------------------------------- the steps

    private void look(Runnable then) {
        if (busy()) return;
        state = "looking";
        problem = null;
        UpdateDownload d = job = new UpdateDownload(Updater::trusted, READ_MS);
        work(() -> {
            UpdateInfo found = null;
            String why = null;
            try {
                found = SIGNED ? news(d)
                        : UpdateInfo.parse(d.text(new URL(page() + BuildConfig.UPDATE_ABOUT), 4096));
                if (found == null) why = "page";
            } catch (UpdateNews.Refused e) {
                Log.w(TAG, "update news refused: " + e.getMessage());
                if (!e.older) why = "page"; // older: this device already has more than that
            } catch (UpdateDownload.NotThere e) {
                why = "page";
            } catch (IOException e) {
                why = "offline";
            }
            if (found != null) sweep(offered(found) ? found : null);
            UpdateInfo info = found;
            String reason = why;
            main.post(() -> {
                job = null;
                problem = reason;
                if (reason == null) {
                    lookedAt = SystemClock.elapsedRealtime();
                    known = offered(info) ? info : null;
                    prefs.edit().putString(KNOWN, known == null ? null : known.text()).apply();
                }
                state = ready();
                if (then != null && known != null && reason == null) then.run();
                tell();
            });
        });
    }

    private String channel() {
        return "beta".equals(prefs.getString(CHANNEL, null)) ? "beta" : "stable";
    }

    private String page() {
        return SIGNED ? PAGE + channel() + "/" : PAGE;
    }

    /** Worker. The signed news on this device's channel, and what must be remembered of it. */
    private UpdateInfo news(UpdateDownload d) throws IOException, UpdateNews.Refused {
        byte[] json = d.bytes(new URL(page() + "update.json"), UpdateNews.MOST_BYTES);
        byte[] signature = d.bytes(new URL(page() + "update.json.sig"), 512);
        // A box may not know the time yet: it is at least as late as what was seen before.
        long now = Math.max(System.currentTimeMillis() / 1000,
                Math.max(BuildConfig.BUILD, prefs.getLong(NEWEST, 0)));
        long highest = Math.max(BuildConfig.VERSION_CODE, prefs.getLong(HIGHEST, 0));
        UpdateNews n = UpdateNews.read(json, signature, BuildConfig.UPDATE_KEYS,
                activity.getPackageName(), channel(), now, highest, Updater::trusted);
        prefs.edit().putLong(HIGHEST, n.versionCode).putLong(NEWEST, n.issuedAt)
                .putLong(KNOWN_VERSION, n.versionCode).putString(KNOWN_URL, n.url.toString())
                .apply();
        return n.info;
    }

    /** Always looks first: the page may hold a newer app than the one this device knows. */
    private void get() {
        look(this::download);
    }

    private void download() {
        if ("ready".equals(state)) return;
        UpdateInfo info = known;
        File to = apk(info);
        File part = new File(folder, info.sha256 + ".part");
        done = part.length();
        // The download, Android's copy of it and the unpacked app.
        long need = info.size * 4 - done;
        if (activity.getCacheDir().getUsableSpace() < need) {
            problem = "space";
            return;
        }
        state = "getting";
        problem = null;
        UpdateDownload d = job = new UpdateDownload(Updater::trusted, READ_MS, 1000, 3000, 6000, 10_000);
        long[] told = {0};
        work(() -> {
            String why = null;
            try {
                if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("no folder");
                String from = SIGNED ? prefs.getString(KNOWN_URL, "") : page() + BuildConfig.UPDATE_FILE;
                d.file(new URL(from), info, part, to, bytes -> {
                    long now = SystemClock.elapsedRealtime();
                    if (now - told[0] < TELL_EVERY_MS) return;
                    told[0] = now;
                    main.post(() -> {
                        if (!"getting".equals(state)) return;
                        done = bytes;
                        tell();
                    });
                });
                if (!ours(to)) {
                    remove(to);
                    why = "wrong";
                }
            } catch (UpdateDownload.Stopped e) {
                why = "stopped";
            } catch (UpdateDownload.WrongFile | UpdateDownload.NotThere e) {
                // Mostly a new app being put on the page at this very moment.
                Log.w(TAG, "update refused", e);
                why = "changed";
            } catch (IOException e) {
                Log.w(TAG, "update broke off", e);
                why = "broke";
            }
            String reason = why;
            main.post(() -> {
                job = null;
                problem = reason;
                state = ready();
                tell();
            });
        });
    }

    /** Checks the file once more, then opens Android's installer (or its permission first). */
    private void install() {
        if (busy() || known == null) return;
        if (!"ready".equals(ready())) {
            state = ready();
            return;
        }
        if (!mayInstall()) {
            state = "allow";
            problem = null;
            return;
        }
        UpdateInfo info = known;
        File file = apk(info);
        state = "checking";
        problem = null;
        work(() -> {
            boolean good = false;
            try {
                good = info.sha256.equals(UpdateDownload.sha256(file)) && ours(file);
            } catch (IOException e) {
                Log.w(TAG, "the update can't be read", e);
            }
            if (!good) remove(file);
            boolean go = good;
            main.post(() -> {
                state = ready();
                if (!go) problem = "wrong";
                else if (openInstaller(file)) state = "installer";
                else problem = "noInstaller";
                tell();
            });
        });
    }

    @SuppressLint("RequestInstallPackagesPolicy") // only this app itself, see ours()
    private boolean openInstaller(File file) {
        // This app lies on its side and a phone's home screen stands up. When Android closes this
        // app to replace it, that turn makes Android 15's installer lose count and say "App not
        // installed" although it is. So a phone stands up before. A TV or tablet does not turn.
        PackageManager pm = activity.getPackageManager();
        Configuration c = activity.getResources().getConfiguration();
        if (c.smallestScreenWidthDp < 600
                && pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN)
                && !pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK)) {
            turned = true;
            activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        }
        Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".updates", file);
        // The first one goes straight to Android's installer; ACTION_VIEW may ask which app.
        for (String action : new String[] {Intent.ACTION_INSTALL_PACKAGE, Intent.ACTION_VIEW}) {
            try {
                // A task of its own: this app is stopped while it is replaced, and Android's
                // "Open" button must still be there afterwards.
                activity.startActivity(new Intent(action).setDataAndType(uri, APK)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
                return true;
            } catch (ActivityNotFoundException | SecurityException e) {
                Log.w(TAG, "no installer for " + action, e);
            }
        }
        return false;
    }

    private static boolean trusted(URL url) {
        return UpdateInfo.trusted(url, PAGE, BuildConfig.UPDATE_STORE);
    }

    private boolean mayInstall() {
        return activity.getPackageManager().canRequestPackageInstalls();
    }

    /** Android's own switch "Allow from this source"; only the player can turn it on. */
    private void askAndroid() {
        if (busy() || !"ready".equals(ready())) return;
        // Kept on disk at once: Android may stop the app when the switch changes.
        prefs.edit().putLong(ALLOW_ASKED, System.currentTimeMillis()).commit();
        for (Intent i : new Intent[] {
                new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.fromParts("package", activity.getPackageName(), null)),
                new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES), // some TVs know only the list
                new Intent(Settings.ACTION_SETTINGS)}) {
            try {
                activity.startActivity(i);
                return;
            } catch (ActivityNotFoundException | SecurityException e) {
                Log.w(TAG, "no such settings page", e);
            }
        }
        prefs.edit().remove(ALLOW_ASKED).apply();
        problem = "noSettings";
    }

    // ---------------------------------------------------------------- helpers

    /** The main app is offered when it is newer, and always to someone on a test app. */
    private boolean offered(UpdateInfo info) {
        return on && info != null && info.build != BuildConfig.BUILD && (test || info.newerThan(BuildConfig.BUILD));
    }

    private boolean busy() {
        return "looking".equals(state) || "getting".equals(state) || "checking".equals(state);
    }

    /** Where a step ends: "ready" when the known app is here in full, else "none". */
    private String ready() {
        return known != null && apk(known).length() == known.size ? "ready" : "none";
    }

    private File apk(UpdateInfo info) {
        return new File(folder, info.sha256 + ".apk");
    }

    private void work(Runnable r) {
        if (!released) worker.execute(r);
    }

    /** Worker: deletes everything but the known app and its unfinished download. */
    private void sweep(UpdateInfo keep) {
        File[] files = folder.listFiles();
        if (files == null) return;
        for (File f : files) {
            if (keep == null || !f.getName().startsWith(keep.sha256)) remove(f);
        }
    }

    private static void remove(File f) {
        if (f.exists() && !f.delete()) Log.w(TAG, "an old update stays");
    }

    /** The same app, signed with the same key. Android checks it again when it installs. */
    private boolean ours(File file) {
        PackageManager pm = activity.getPackageManager();
        try {
            PackageInfo there = signed(pm, file);
            if (there == null || !activity.getPackageName().equals(there.packageName)) return false;
            if (SIGNED && version(there) != prefs.getLong(KNOWN_VERSION, -1)) return false;
            Set<Signature> a = keys(there);
            Set<Signature> b = keys(signed(pm, null));
            return !a.isEmpty() && a.equals(b);
        } catch (PackageManager.NameNotFoundException | RuntimeException e) {
            Log.w(TAG, "the update can't be checked", e);
            return false;
        }
    }

    @SuppressWarnings("deprecation")
    private static long version(PackageInfo p) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? p.getLongVersionCode() : p.versionCode;
    }

    @SuppressWarnings("deprecation") // the newer flag reads no key from a file on some Android 9s
    @SuppressLint("PackageManagerGetSignatures") // all keys are compared, not only the first
    private PackageInfo signed(PackageManager pm, File file)
            throws PackageManager.NameNotFoundException {
        int flags = PackageManager.GET_SIGNATURES;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            flags |= PackageManager.GET_SIGNING_CERTIFICATES;
        }
        return file == null ? pm.getPackageInfo(activity.getPackageName(), flags)
                : pm.getPackageArchiveInfo(file.getPath(), flags);
    }

    @SuppressWarnings("deprecation")
    private static Set<Signature> keys(PackageInfo p) {
        Signature[] s = null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && p.signingInfo != null) {
            s = p.signingInfo.getApkContentsSigners();
        }
        if (s == null || s.length == 0) s = p.signatures;
        return s == null ? new HashSet<>() : new HashSet<>(Arrays.asList(s));
    }

    private void tell() {
        if (released) return;
        UpdateInfo k = known;
        sink.send(PoseJson.update(state, problem, BuildConfig.BUILD, test,
                k == null ? 0 : k.build, k != null && k.newerThan(BuildConfig.BUILD),
                k == null ? 0 : k.size, done));
    }
}
