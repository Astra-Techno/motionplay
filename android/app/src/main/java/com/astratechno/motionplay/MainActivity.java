package com.astratechno.motionplay;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.ConsoleMessage;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicReference;

/**
 * MotionPlay for Android: the web games, bundled in the APK, run in a WebView; the body is
 * tracked natively (PoseTracker) and each pose goes to the page as a message. A test overlay
 * with poses per second, model time and camera-to-game delay is hidden until asked for.
 *
 * Remote: arrows move, OK presses Enter, Back goes back, Menu or Info shows/hides the
 * overlay, the red key (or the overlay's Camera button) switches camera.
 *
 * A phone as the TV's camera: on a device without a camera (a TV), the app waits for a phone
 * on the home Wi-Fi (PhoneCameraHost) and the page shows a QR code. The same app on the phone
 * then runs in camera mode (TvCameraSender): it tracks the players and sends the TV only the
 * body points; the TV hands them to its page as if its own camera had tracked them.
 */
public class MainActivity extends ComponentActivity
        implements PoseTracker.Listener, PhoneCameraHost.Listener, TvCameraSender.Listener {
    static final String HOST = "appassets.androidplatform.net";
    static final String ORIGIN = "https://" + HOST;
    private static final String TAG = "MotionPlay";

    /** What the page may ask of this app; told to it in the answer to its hello. */
    private static final String[] CAN = {"say", "listen", "hush", "linkStart", "linkState",
            "linkRelease", "tvCamera", "photo", "start", "stop", "warm", "busy", "bat", "people",
            "stay", "profile", "view", "save", "documents", "store", "update", "report"};
    /** Only the commercial app. */
    private static final String[] CAN_TOO = {"licence", "console"};

    private FrameLayout root;
    /** Null while the games can't be shown: a notice stands in its place. */
    private WebView web;
    private NoticePanel notice;
    private final RestartGuard restarts = new RestartGuard();
    /** The page belongs to visitors: their Back key must not close the app. */
    private boolean stay;
    /** The page's path in the app, as the player sees it now. */
    private String path = "/";
    /** Where the page was when Android stopped it, until the new one has been told; or null. */
    private String restartedAt;
    private boolean restartedByCrash;
    /** The drawing part was stopped while the app was in the background: show it on return. */
    private boolean webOwed;
    private boolean inFront;
    /** The test numbers (hidden by default) and, on a device with a camera, its two buttons. */
    private TextView overlay;
    private LinearLayout overlayBox;
    private View cameraButtons;
    private static final String PREFS = "motionplay";
    private static final String SHOW_STATS = "showStats";
    // Kept for when Android closes the app in the background.
    private static final String CAMERA_MODE = "cameraMode";
    private static final String TV_HOST = "tvHost";
    private static final String TV_PORT = "tvPort";
    private boolean statsShown;
    private PoseTracker tracker;
    private Voice voice;
    /** A listen request waiting for the microphone permission (id, language, ms). */
    private int pendingListenId;
    private String pendingListenLang;
    private int pendingListenMs;
    private JavaScriptReplyProxy page;
    private final Handler main = new Handler(Looper.getMainLooper());
    /** Newest pose not yet handed to the page: older ones are dropped, never queued. */
    private final AtomicReference<String> pendingPose = new AtomicReference<>();
    private volatile long bridgeDrops;
    private volatile boolean startWanted;
    /** The page's game follows a bat: this device's camera, or the phone's, looks for it. */
    private boolean batWanted;
    /** How many people the page's game looks for. */
    private int peopleWanted = PoseTracker.NUM_POSES;
    /** The page shows a small picture of this device's camera. */
    private boolean viewWanted;
    private int viewSide;
    private int viewEveryMs;
    /** A picture or a song the page asked the player to choose. */
    private ValueCallback<Uri[]> fileWanted;
    private ClipSaver clips;
    private Updater updater;
    private NativeStore store;
    /** Null in the free app. */
    private volatile Licensing licensing;
    /** The operator's phone; null in the free app. Main thread. */
    private Console console;
    private Account account;
    /** OK went down in a text field: what follows of that press belongs to the field too. */
    private boolean okTypes;

    /** A phone that lies flat cannot see the player: the page says so. Main thread. */
    private final FlatCheck flatCheck = new FlatCheck();
    private boolean tiltOn;
    private final SensorEventListener tilt = new SensorEventListener() {
        @Override
        public void onSensorChanged(SensorEvent e) {
            Boolean flat = flatCheck.update(e.values[2], SystemClock.elapsedRealtime());
            if (flat != null) sendToPage(PoseJson.flat(flat));
        }

        @Override
        public void onAccuracyChanged(Sensor sensor, int accuracy) {
        }
    };

    // TV side: a phone as the camera.
    private PhoneCameraHost host;
    /** This device waits for a phone whenever the app is on the screen. */
    private boolean hostWanted;
    private Pairings phones;
    private WifiManager.MulticastLock multicastLock;
    private String phoneNote = "";
    // Phone side: camera mode for a TV.
    private TvCameraSender sender;
    private Pairings tvs;
    /** What the TV wants of this phone now, LinkProtocol.WISH_*. */
    private int tvWishes;
    private volatile boolean cameraMode;
    private CameraPanel cameraPanel;
    /** Whether the phone's camera really works, for the camera screen. */
    private final CameraHealth cameraHealth = new CameraHealth(SystemClock.elapsedRealtime());
    /** What went wrong with the typed address, shown instead of the link's state. */
    private String linkNote = "";

    // Numbers the page reports (main thread).
    private int gameFps = -1;
    private int gameHz = -1;
    private int delayP50 = -1;
    private int delayP95 = -1;
    private int clockMisses;
    private long lastReportMs;
    /** When the page last heard how this device's camera is doing. */
    private long lastHealthMs;

    private final ActivityResultLauncher<String> cameraPermission =
            registerForActivityResult(new ActivityResultContracts.RequestPermission(), granted -> {
                if (granted) {
                    if (cameraMode) cameraStarting();
                    if (startWanted || cameraMode) tracker.start();
                } else if (cameraMode) {
                    cameraDenied();
                } else {
                    sendStatus(PoseJson.status("error", "permission_denied",
                            BuildConfig.PRODUCT_NAME + " needs the camera to see your moves.",
                            null));
                }
            });

    /** Only the one file the player picks is read; the app asks for no storage permission. */
    private final ActivityResultLauncher<Intent> chooseFile =
            registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), r -> {
                ValueCallback<Uri[]> to = fileWanted;
                fileWanted = null;
                if (to != null) {
                    to.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(
                            r.getResultCode(), r.getData()));
                }
            });

    private final ActivityResultLauncher<String> micPermission =
            registerForActivityResult(new ActivityResultContracts.RequestPermission(), granted -> {
                int id = pendingListenId;
                pendingListenId = 0;
                if (id == 0) return;
                if (granted) voice.listen(id, pendingListenLang, pendingListenMs);
                else voice.listenDenied(id);
            });

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        tracker = new PoseTracker(this, this, this);
        voice = new Voice(this, main, this::sendToPage);
        clips = new ClipSaver(this, this::sendToPage);
        updater = new Updater(this, main, this::sendToPage);
        store = new NativeStore(this);
        if (BuildConfig.COMMERCIAL) {
            licensing = new Licensing(this, store, () -> sendLicence(""));
            console = new Console(getAssets(), deviceName(), this::sendToPage,
                    () -> main.post(this::sendConsole));
        }
        phones = pairings("phones");
        tvs = pairings("tvs");
        account = new Account(this, main);

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        buildOverlay(root);
        buildCameraPanel(root);
        setContentView(root);
        hideSystemBars();

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (cameraMode) leaveCameraMode();
                else if (web != null && web.canGoBack()) web.goBack();
                else if (web == null || !stay) finish();
            }
        });

        if (canShowWeb()) {
            buildWeb();
            // Android may have closed the app before it could keep the page: then from the start.
            if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) {
                web.loadUrl(ORIGIN + "/");
            }
        }
        main.postDelayed(this::refreshOverlay, 500);

        // A TV has no camera: be ready for a phone right away, so a phone can find it.
        if (!getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) {
            hostWanted = true; // from onStart on
        }
        if (savedInstanceState == null) handleIntent(getIntent());
        else comeBackAsCamera(savedInstanceState);
    }

    private Pairings pairings(String kind) {
        SharedPreferences prefs = getSharedPreferences("motionplay-link", MODE_PRIVATE);
        return new Pairings(new Pairings.Store() {
            @Override
            public String read() {
                return prefs.getString(kind, null);
            }

            @SuppressLint("ApplySharedPref") // a TV box may be unplugged the next moment
            @Override
            public void write(String text) {
                prefs.edit().putString(kind, text).commit();
            }
        });
    }

    // ---------------------------------------------------------------- the games' web view

    /** False, with a notice on the screen, when this device can't show the games. */
    private boolean canShowWeb() {
        String agent = null;
        boolean bridge = false;
        try {
            agent = WebSettings.getDefaultUserAgent(this); // throws without a WebView
            bridge = WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER);
        } catch (Throwable e) {
            Log.e(TAG, "no WebView", e);
        }
        String problem = WebViewCheck.problem(agent, bridge);
        if (problem == null) return true;
        showNotice(new NoticePanel(this, "The games can't start on this device yet",
                WebViewCheck.words(problem, WebViewCheck.version(agent), BuildConfig.PRODUCT_NAME))
                .button("Update", this::openWebViewUpdate)
                .button("Try again", this::recreate));
        return false;
    }

    private void openWebViewUpdate() {
        String id = "com.google.android.webview";
        try {
            PackageInfo now = WebViewCompat.getCurrentWebViewPackage(this);
            if (now != null) id = now.packageName;
        } catch (Throwable e) {
            Log.w(TAG, "which WebView?", e);
        }
        for (String address : new String[] {"market://details?id=" + id,
                "https://play.google.com/store/apps/details?id=" + id}) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(address)));
                return;
            } catch (Exception e) {
                Log.w(TAG, "can't open " + address, e);
            }
        }
        Toast.makeText(this, "There is no app store on this device.", Toast.LENGTH_LONG).show();
    }

    /** Under the overlay and the camera screen. */
    private void showNotice(NoticePanel panel) {
        hideNotice();
        notice = panel;
        root.addView(panel, 0, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    private void hideNotice() {
        if (notice != null) root.removeView(notice);
        notice = null;
    }

    /** Main thread. A new web view under everything else, with nothing loaded yet. */
    @SuppressLint("SetJavaScriptEnabled")
    private void buildWeb() {
        web = new WebView(this);
        root.addView(web, 0, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true); // chrome://inspect on a computer
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // game music and sounds
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/", new WebAssetHandler(getAssets()))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest r) {
                Uri url = r.getUrl();
                if (HOST.equals(url.getHost())) return false;
                // Anything else opens outside the app, never inside it.
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (Exception ignored) {
                    // no browser on this device
                }
                return true;
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                Uri u = url == null ? null : Uri.parse(url);
                if (view == web && u != null && HOST.equals(u.getHost()) && u.getPath() != null) {
                    path = u.getPath();
                }
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                webGone(view, detail.didCrash());
                return true; // the app stays; without this Android would close it
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                request.deny(); // the app owns the camera; the page never opens it
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> chosen,
                    FileChooserParams wanted) {
                if (fileWanted != null) fileWanted.onReceiveValue(null);
                fileWanted = chosen;
                try {
                    chooseFile.launch(wanted.createIntent());
                    return true;
                } catch (Exception e) {
                    fileWanted = null; // a TV has nothing to choose files with
                    return false;
                }
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.d(TAG, "page: " + m.message());
                return true;
            }
        });
        // canShowWeb() made sure that this WebView has it.
        WebViewCompat.addWebMessageListener(web, "MotionPlayNative",
                Collections.singleton(ORIGIN), this::onPageMessage);
        if (cameraMode) {
            web.onPause();
            web.setVisibility(View.INVISIBLE);
        } else {
            web.requestFocus();
        }
    }

    /**
     * Main thread. Android stopped the part that draws the games: no memory left, or a crash in
     * the graphics driver. The app goes on: a new web view, the page again, and the page is told.
     */
    private void webGone(WebView view, boolean crashed) {
        Log.e(TAG, "the web view's process " + (crashed ? "crashed" : "was stopped") + " at " + path);
        if (view != web) { // one already replaced
            view.destroy();
            return;
        }
        page = null;
        pendingPose.set(null);
        fileWanted = null;
        root.removeView(view);
        view.destroy();
        web = null;
        voice.hush();
        startWanted = false;
        viewWanted = false;
        batWanted = false;
        peopleWanted = PoseTracker.NUM_POSES;
        followTilt();
        if (!cameraMode) {
            tracker.showView(false);
            tracker.followBat(false);
            tracker.stop();
        }
        if (host != null) {
            host.wantBat(false);
            host.wantRest(true);
        }
        restartedAt = path;
        restartedByCrash = crashed;
        switch (restarts.ended(SystemClock.elapsedRealtime())) {
            case WAIT:
                showNotice(new NoticePanel(this, "The games stopped",
                        "This device may be short of memory. Close other apps, or switch the "
                                + "device off and on, then start again.")
                        .button("Start again", () -> {
                            restarts.again();
                            path = "/";
                            showWebAgain();
                        }));
                break;
            case START_PAGE:
                path = "/";
                main.post(this::showWebAgain);
                break;
            default:
                main.post(this::showWebAgain);
        }
    }

    private void showWebAgain() {
        if (web != null) return;
        webOwed = !inFront;
        if (webOwed) return; // in the background the memory is better left to others
        hideNotice();
        buildWeb();
        web.loadUrl(ORIGIN + path);
    }

    @Override
    protected void onNewIntent(@NonNull Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    /**
     * motionplay://link?h=192.168.1.23&p=47821&k=SECRET from the TV's QR code page: camera mode.
     * Any page on the web can open such an address, so one without the secret connects only to a
     * TV this phone knows; an older TV's (no secret) is asked about first.
     */
    private void handleIntent(Intent intent) {
        Uri data = intent == null ? null : intent.getData();
        if (data == null || !LinkPage.SCHEME.equals(data.getScheme())
                || !"link".equals(data.getHost())) return;
        String h = data.getQueryParameter("h");
        int p;
        try {
            p = Integer.parseInt(String.valueOf(data.getQueryParameter("p")));
        } catch (NumberFormatException e) {
            p = 0;
        }
        if (!LinkPage.isPrivateIpv4(h) || !LinkPage.validPort(p)) {
            enterCameraMode();
            return;
        }
        // Opened again from the list of recent apps: that code was used up long ago.
        boolean old = (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        String secret = old ? null : data.getQueryParameter("k");
        if (secret != null || old || !BuildConfig.LINK_V1) {
            connectTo(h, p, secret);
            return;
        }
        int port = p;
        new AlertDialog.Builder(this)
                .setMessage("Use this phone as the camera for the TV at " + h + "?")
                .setPositiveButton("Yes", (d, w) -> connectTo(h, port, null))
                .setNegativeButton("No", null)
                .show();
    }

    /** Android closed the app while this phone was a TV's camera: on with it. */
    private void comeBackAsCamera(Bundle saved) {
        if (!saved.getBoolean(CAMERA_MODE)) return;
        String h = saved.getString(TV_HOST);
        int p = saved.getInt(TV_PORT);
        if (LinkPage.isPrivateIpv4(h) && LinkPage.validPort(p)) connectTo(h, p, null);
        else enterCameraMode();
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
        out.putBoolean(CAMERA_MODE, cameraMode);
        TvCameraSender s = sender;
        if (s != null) {
            out.putString(TV_HOST, s.goalHost());
            out.putInt(TV_PORT, s.goalPort());
        }
    }

    @Override
    protected void onStart() {
        super.onStart();
        if (hostWanted) {
            startHost();
            sendLinkState();
        }
        if (console != null) {
            console.resume();
            sendConsole();
        }
    }

    /** In standby or behind another app this device needs no phone: nothing stays open. */
    @Override
    protected void onStop() {
        stopHost();
        if (console != null) console.pause(); // the phones stay paired
        super.onStop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        inFront = true;
        hideSystemBars();
        if (webOwed) showWebAgain();
        tracker.health.paused(false);
        updater.resumed(startWanted || cameraMode);
        if (!cameraMode) {
            if (web != null) web.onResume();
            return;
        }
        // Back from another app or the settings: the camera opens again, or is now allowed.
        boolean wasDenied = cameraHealth.state(SystemClock.elapsedRealtime())
                == CameraHealth.State.DENIED;
        if (tracker.isRunning()) {
            cameraStarting();
        } else if (wasDenied && cameraAllowed()) {
            cameraStarting();
            startTracking();
        }
        renderCameraPanel();
    }

    @Override
    protected void onPause() {
        inFront = false;
        voice.hush();
        tracker.health.paused(true); // Android closes the camera: a TV that waits for it is told
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        startWanted = false;
        page = null;
        followTilt();
        stopSender();
        stopHost();
        tracker.release();
        voice.release();
        clips.release();
        updater.release();
        if (console != null) console.off();
        if (licensing != null) licensing.release();
        store.release();
        account.release();
        if (web != null) {
            root.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    // ---------------------------------------------------------------- page messages

    private void onPageMessage(@NonNull WebView view, @NonNull WebMessageCompat message,
            @NonNull Uri origin, boolean isMainFrame, @NonNull JavaScriptReplyProxy reply) {
        if (!isMainFrame || !HOST.equals(origin.getHost())) return;
        String data = message.getData();
        if (data == null) return;
        try {
            JSONObject m = new JSONObject(data);
            switch (m.optString("t")) {
                case "hello":
                    page = reply; // one answer channel per loaded page
                    sendToPage(PoseJson.app(getPackageName(), BuildConfig.PRODUCT_NAME,
                            BuildConfig.BUILD, BuildConfig.COMMERCIAL, can(), restartedAt,
                            restartedByCrash, restarts.total()));
                    restartedAt = null;
                    voice.announce();
                    break;
                case "say":
                    page = reply;
                    voice.say(m.optInt("id"), m.optString("text"), m.optString("lang", "en-IN"),
                            (float) m.optDouble("volume", 1));
                    break;
                case "listen":
                    page = reply;
                    listen(m.optInt("id"), m.optString("lang", "en-IN"), m.optInt("ms", 5000));
                    break;
                case "hush":
                    voice.hush();
                    break;
                case "linkStart":
                    page = reply;
                    hostWanted = true;
                    startHost();
                    sendLinkState();
                    break;
                case "linkRelease":
                    page = reply;
                    if (host != null) host.release();
                    phoneNote = "";
                    sendLinkState(); // with a new code
                    break;
                case "linkState":
                    page = reply;
                    sendLinkState(); // only when this device waits for a phone
                    break;
                case "tvCamera":
                    enterCameraMode();
                    break;
                case "photo":
                    page = reply;
                    if (tracker.isRunning() && !cameraMode) tracker.requestPhoto(m.optInt("id"));
                    else sendToPage(PoseJson.photo(m.optInt("id"), null));
                    break;
                case "start":
                    page = reply;
                    startWanted = true;
                    updater.pause(); // the Wi-Fi may carry the phone's moves now
                    if (host != null) host.wantRest(false);
                    if (cameraMode) break; // the camera works for the TV now
                    // Each game begins with everybody; a slow device may ask for fewer later.
                    peopleWanted = PoseTracker.NUM_POSES;
                    tracker.lookFor(peopleWanted);
                    if (usingPhone()) {
                        tracker.stop();
                        sendStatus(PoseJson.status("running", null, null, "phone"));
                    } else {
                        startTracking();
                        flatCheck.reset(); // tell this page how the phone lies
                    }
                    followTilt();
                    break;
                case "warm":
                    // The camera stays closed. A TV's phone has a model of its own.
                    if (!cameraMode && host == null && getPackageManager()
                            .hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) tracker.warm();
                    break;
                case "stay":
                    stay = m.optBoolean("on");
                    break;
                case "busy":
                    tracker.pageBusy(m.optBoolean("on"));
                    break;
                case "bat":
                    batWanted = m.optBoolean("on");
                    if (!cameraMode) tracker.followBat(batWanted);
                    if (host != null) host.wantBat(batWanted);
                    break;
                case "people":
                    peopleWanted = m.optInt("max", PoseTracker.NUM_POSES);
                    if (!cameraMode) tracker.lookFor(peopleWanted);
                    break;
                case "profile":
                    if (!cameraMode) tracker.useProfile(m.optString("name"));
                    break;
                case "view":
                    page = reply;
                    viewWanted = m.optBoolean("on");
                    viewSide = m.optInt("side");
                    viewEveryMs = m.optInt("every");
                    tracker.showView(viewWanted && !cameraMode, viewSide, viewEveryMs);
                    break;
                case "stop":
                    startWanted = false;
                    viewWanted = false;
                    tracker.showView(false);
                    followTilt();
                    if (host != null) host.wantRest(true);
                    if (!cameraMode) tracker.stop();
                    break;
                case "save":
                    page = reply;
                    clips.part(m.optInt("id"), m.optInt("part"), m.optString("data"),
                            m.optBoolean("last"), m.optString("name"), m.optString("mime"));
                    break;
                case "store":
                    page = reply;
                    store(m);
                    break;
                case "console":
                    page = reply;
                    console(m);
                    break;
                case "licence":
                    page = reply;
                    licence(m);
                    break;
                case "update":
                    page = reply;
                    updater.ask(m.optString("do"), startWanted || cameraMode);
                    break;
                case "account":
                    account.ask(data, reply, reply::postMessage); // answers go to this page only
                    break;
                case "report":
                    gameFps = m.optInt("fps", -1);
                    gameHz = m.optInt("hz", -1);
                    delayP50 = m.optInt("delayP50", -1);
                    delayP95 = m.optInt("delayP95", -1);
                    clockMisses = m.optInt("clockMisses", 0);
                    lastReportMs = SystemClock.elapsedRealtime();
                    break;
                default:
                    break;
            }
        } catch (Exception e) {
            Log.w(TAG, "bad page message", e);
        }
    }

    /** The app's own storage, for the page (see StoreRules for what it may). */
    private void store(JSONObject m) {
        int id = m.optInt("id");
        store.ask(m.optString("op"), m.optString("ns"), m.isNull("key") ? null : m.optString("key"),
                m.isNull("value") ? null : m.optString("value"), true,
                (ok, value, code) -> sendToPage(PoseJson.stored(id, ok, value, code)));
    }

    private static String[] can() {
        if (!BuildConfig.COMMERCIAL) return CAN;
        String[] all = Arrays.copyOf(CAN, CAN.length + CAN_TOO.length);
        System.arraycopy(CAN_TOO, 0, all, CAN.length, CAN_TOO.length);
        return all;
    }

    /** The operator's phone: switched on and off at the desk, and what the desk answers it. */
    private void console(JSONObject m) {
        if (console == null) return;
        if (m.has("answer")) {
            console.answer(m.optInt("id"), m.optString("answer"));
            return;
        }
        switch (m.optString("do")) {
            case "on":
                console.on();
                break;
            case "off":
                console.off();
                break;
            case "end":
                console.end(m.optString("phone"));
                break;
            default: // look
                break;
        }
        sendConsole();
    }

    private void sendConsole() {
        main.removeCallbacks(consoleCode);
        if (console == null) return;
        sendToPage(console.json(lanAddress()));
        long left = console.codeLeftMs();
        if (left > 0) main.postDelayed(consoleCode, left + 100); // then the code is a new one
    }

    private final Runnable consoleCode = this::sendConsole;

    /** What the licence allows, or a new one somebody pasted (see packages/game-kit venue/licence.ts). */
    private void licence(JSONObject m) {
        if (licensing == null) return;
        if (!"use".equals(m.optString("do"))) {
            sendLicence("");
            return;
        }
        int id = m.optInt("id");
        licensing.use(m.optString("text"), problem -> sendLicence(",\"id\":" + id
                + (problem == null ? "" : ",\"problem\":\"" + problem + "\"")));
    }

    /** extra: more fields, beginning with a comma. Nothing is sent before the state is known. */
    private void sendLicence(String extra) {
        Licensing l = licensing;
        String json = l == null ? null : l.json(extra);
        if (json != null) sendToPage(json);
    }

    /** Listens to how the phone lies only while a game uses this device's own camera. */
    private void followTilt() {
        boolean on = startWanted && !cameraMode && !usingPhone();
        if (on == tiltOn) return;
        SensorManager sensors = getSystemService(SensorManager.class);
        if (sensors == null) return;
        if (!on) {
            tiltOn = false;
            sensors.unregisterListener(tilt);
            return;
        }
        Sensor s = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        if (s == null) return; // a TV box
        flatCheck.reset();
        tiltOn = sensors.registerListener(tilt, s, SensorManager.SENSOR_DELAY_NORMAL, main);
    }

    private boolean cameraAllowed() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
                == PackageManager.PERMISSION_GRANTED;
    }

    private void startTracking() {
        if (cameraAllowed()) {
            tracker.start();
        } else if (!cameraMode && !PoseTracker.cameraThere(this)) {
            // A TV that waits for a phone: there is nothing to allow.
            sendStatus(PoseJson.status("error", "no_camera",
                    "This device has no camera the app can use.", null));
        } else {
            if (cameraMode) cameraHealth.denied(); // until they tap Allow
            cameraPermission.launch(Manifest.permission.CAMERA);
        }
    }

    /** Microphone first: the permission is asked the first time the game listens. */
    private void listen(int id, String lang, int ms) {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED) {
            voice.listen(id, lang, ms);
            return;
        }
        if (pendingListenId != 0) voice.listenDenied(pendingListenId); // superseded
        pendingListenId = id;
        pendingListenLang = lang;
        pendingListenMs = ms;
        micPermission.launch(Manifest.permission.RECORD_AUDIO);
    }

    @Override
    public void onPhoto(String json) {
        sendToPage(json);
    }

    /** Main thread or not: messages to the page go out on the main thread. */
    private void sendToPage(String json) {
        main.post(() -> {
            if (page != null) page.postMessage(json);
        });
    }

    @Override
    public void onPose(PoseFrame frame) {
        TvCameraSender s = sender;
        if (cameraMode && s != null) {
            s.sendPose(frame);
            return;
        }
        if (usingPhone()) return; // a phone is the camera now
        toPage(frame);
    }

    @Override
    public void onPicture(Bitmap picture, PoseFrame frame, boolean mirror) {
        if (!cameraMode) return; // only the camera screen shows it; it goes nowhere else
        cameraPanel.preview.show(picture, frame.bodies, mirror);
        if (cameraHealth.frame(frame.bodies.length, SystemClock.elapsedRealtime())) {
            main.post(this::renderCameraPanel);
        }
    }

    /** The newest pose to the page; an older one still waiting is dropped, never queued. */
    private void toPage(PoseFrame frame) {
        String json = frame.toJson();
        if (pendingPose.getAndSet(json) != null) {
            bridgeDrops++; // the page was busy: the newer pose replaces it
            return;
        }
        main.post(() -> {
            String latest = pendingPose.getAndSet(null);
            if (latest != null && page != null) page.postMessage(latest);
        });
    }

    @Override
    public void onStatus(String json) {
        if (cameraMode) {
            cameraStatus(json);
            return;
        }
        if (usingPhone()) return;
        sendStatus(json);
    }

    // ---------------------------------------------------------------- TV: a phone as the camera

    private boolean usingPhone() {
        PhoneCameraHost h = host;
        return h != null && h.connected();
    }

    private void startHost() {
        if (host != null && host.isRunning()) return;
        String cameraApp = getString(R.string.camera_app_id);
        LinkPage.App app = new LinkPage.App(BuildConfig.PRODUCT_NAME,
                cameraApp.isEmpty() ? getPackageName() : cameraApp, BuildConfig.CAMERA_APK_URL);
        host = new PhoneCameraHost(deviceName(), app, phones, BuildConfig.LINK_V1, this);
        host.wantBat(batWanted);
        host.wantRest(!startWanted);
        try {
            host.start();
        } catch (Exception e) {
            Log.w(TAG, "phone camera link could not start", e);
            host = null;
            return;
        }
        try {
            WifiManager wifi = getApplicationContext().getSystemService(WifiManager.class);
            if (wifi != null) {
                // Some devices drop broadcast packets (a phone looking for TVs) without it.
                multicastLock = wifi.createMulticastLock("motionplay-phone-camera");
                multicastLock.setReferenceCounted(false);
                multicastLock.acquire();
            }
        } catch (Exception e) {
            Log.w(TAG, "no multicast lock", e);
        }
    }

    private void stopHost() {
        PhoneCameraHost h = host;
        host = null;
        if (h != null) h.stop(); // it says goodbye to the phone on a thread of its own
        if (multicastLock != null && multicastLock.isHeld()) multicastLock.release();
        multicastLock = null;
    }

    /** The link's state for the page: the QR code's address while waiting. */
    private void sendLinkState() {
        PhoneCameraHost h = host;
        if (h == null) return;
        String address = lanAddress();
        String state = h.state();
        if (address == null && !h.connected()) {
            sendToPage(PoseJson.link("off", null, null, deviceName(), null,
                    "Connect the TV to your home Wi-Fi or network cable."));
            return;
        }
        String url = address == null ? null : LinkPage.pageUrl(address, h.pagePort(), h.secret());
        sendToPage(PoseJson.link(state, url, address, deviceName(), h.phoneName(), phoneNote));
    }

    @Override
    public void onPhonePose(PoseFrame frame) {
        if (!startWanted || cameraMode) return;
        toPage(frame);
    }

    @Override
    public void onLinkChanged(String state) {
        main.post(() -> {
            if ("connected".equals(state)) {
                phoneNote = "";
                if (tracker.isRunning() && !cameraMode) tracker.stop(); // the phone takes over
                if (startWanted) sendStatus(PoseJson.status("running", null, null, "phone"));
            }
            sendLinkState();
        });
    }

    @Override
    public void onPhoneStatus(String code, String message) {
        main.post(() -> {
            phoneNote = message;
            sendLinkState();
        });
    }

    @Override
    public void onPhoneHealth(DeviceHealth.Reading r) {
        PhoneCameraHost h = host;
        if (!startWanted || cameraMode || h == null) return;
        sendToPage(PoseJson.health(r, true, h.roundTripMs()));
    }

    /** Asked for by the link to the TV, on its thread. */
    @Override
    public DeviceHealth.Reading health() {
        return tracker.health.read(tracker.inference.percentile(0.5), SystemClock.elapsedRealtime());
    }

    /** Main thread, once a second: how this device's own camera is doing, for the page. */
    private void tellHealth() {
        long now = SystemClock.elapsedRealtime();
        if (now - lastHealthMs < 1000 || !startWanted || cameraMode || usingPhone()
                || !tracker.isRunning()) return;
        lastHealthMs = now;
        sendToPage(PoseJson.health(health(), false, -1));
    }

    private String deviceName() {
        String name = null;
        try {
            name = Settings.Global.getString(getContentResolver(), Settings.Global.DEVICE_NAME);
        } catch (Exception ignored) {
            // not on every device
        }
        if (name == null || name.trim().isEmpty()) name = Build.MODEL;
        return name == null ? BuildConfig.PRODUCT_NAME : name.trim();
    }

    /** This device's address on the home network, or null. */
    private static String lanAddress() {
        List<String[]> candidates = new ArrayList<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address) {
                        candidates.add(new String[] {ni.getName(), a.getHostAddress()});
                    }
                }
            }
        } catch (Exception ignored) {
            return null;
        }
        return LinkPage.pickAddress(candidates);
    }

    // ---------------------------------------------------------------- phone: camera mode

    /** To the TV at this address. secret: from its QR code, or null. */
    private void connectTo(String tvHost, int tvPort, String secret) {
        enterCameraMode();
        TvCameraSender s = sender;
        if (s == null) return;
        linkNote = "";
        s.connect(tvHost, tvPort, secret);
        renderCameraPanel();
    }

    private void enterCameraMode() {
        if (!cameraMode) {
            cameraMode = true;
            linkNote = "";
            cameraStarting();
            if (web != null) {
                web.onPause();
                web.setVisibility(View.INVISIBLE); // not drawn again under each camera picture
            }
            cameraPanel.showTvs(null, cameraActions);
            cameraPanel.setVisibility(View.VISIBLE);
            tvWishes = 0;
            sender = new TvCameraSender(deviceName(), tvs, BuildConfig.LINK_V1, this);
            try {
                sender.start();
            } catch (Exception e) {
                Log.w(TAG, "camera mode could not start", e);
                sender = null;
                cameraHealth.failed(
                        "This phone could not use the Wi-Fi. Check it is on, then tap Try again.");
                renderCameraPanel();
                return;
            }
            updater.pause();
            tracker.stop();
            tracker.followBat(false); // until the TV asks
            tracker.lookFor(PoseTracker.NUM_POSES); // here it has the chip for itself
            tracker.showView(false);
            followTilt();
            startTracking();
        }
        renderCameraPanel();
    }

    private void leaveCameraMode() {
        if (!cameraMode) return;
        cameraMode = false;
        stopSender();
        tracker.stop();
        tracker.rest(false);
        tracker.followBat(batWanted);
        tracker.lookFor(peopleWanted);
        tracker.showView(viewWanted, viewSide, viewEveryMs);
        followTilt();
        cameraPanel.setVisibility(View.GONE);
        cameraPanel.preview.clear();
        if (web != null) {
            web.setVisibility(View.VISIBLE);
            web.onResume();
            web.requestFocus();
        }
        if (startWanted) startTracking(); // a game was open on this phone
    }

    private void stopSender() {
        TvCameraSender s = sender;
        sender = null;
        if (s != null) new Thread(s::stop).start();
    }

    private final CameraPanel.Actions cameraActions = new CameraPanel.Actions() {
        @Override
        public void switchCamera() {
            cameraStarting();
            tracker.switchCamera();
            renderCameraPanel();
        }

        @Override
        public void retryCamera() {
            MainActivity.this.retryCamera();
        }

        @Override
        public void leave() {
            leaveCameraMode();
        }

        @Override
        public void connectTyped(String address) {
            MainActivity.this.connectTyped(address);
        }

        @Override
        public void useTv(TvCameraSender.Tv tv) {
            TvCameraSender s = sender;
            if (s == null) return;
            linkNote = "";
            s.connect(tv);
            renderCameraPanel();
        }
    };

    /** Main thread. The sign goes back to "starting", without the last picture. */
    private void cameraStarting() {
        cameraHealth.starting(SystemClock.elapsedRealtime());
        cameraPanel.preview.clear();
    }

    /** "Try again" or "Allow camera" on the camera screen. */
    private void retryCamera() {
        if (sender == null) { // the Wi-Fi part failed: start all of it again
            leaveCameraMode();
            enterCameraMode();
            return;
        }
        boolean denied = cameraHealth.state(SystemClock.elapsedRealtime())
                == CameraHealth.State.DENIED;
        if (denied && !cameraAllowed()
                && !shouldShowRequestPermissionRationale(Manifest.permission.CAMERA)) {
            // Refused for good: Android no longer asks, only the app's settings can allow it.
            try {
                startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.fromParts("package", getPackageName(), null)));
            } catch (Exception e) {
                Log.w(TAG, "no app settings screen", e);
            }
            return;
        }
        tracker.stop();
        cameraStarting();
        startTracking();
        renderCameraPanel();
    }

    private void cameraDenied() {
        cameraHealth.denied();
        renderCameraPanel();
        tellTv("permission_denied", "The camera is not allowed.");
    }

    private void tellTv(String code, String message) {
        TvCameraSender s = sender;
        if (s != null) new Thread(() -> s.sendStatus(code, "Phone: " + message)).start();
    }

    /** The phone's own camera or model failed: show it, and tell the TV. */
    private void cameraStatus(String json) {
        try {
            JSONObject m = new JSONObject(json);
            String state = m.optString("state");
            if (!"error".equals(state)) return;
            String message = m.optString("message", "The camera could not start.");
            cameraHealth.failed(message);
            main.post(this::renderCameraPanel);
            tellTv(m.optString("code", "tracking_failed"), message);
        } catch (Exception ignored) {
            // not a status we know
        }
    }

    @Override
    public void onTvsFound(List<TvCameraSender.Tv> found) {
        main.post(() -> {
            if (cameraMode) cameraPanel.showTvs(found, cameraActions);
        });
    }

    @Override
    public void onSenderState(String state, String tvName) {
        main.post(() -> {
            followWishes();
            renderCameraPanel();
        });
    }

    @Override
    public void onWishes(int wishes) {
        main.post(() -> {
            tvWishes = wishes;
            followWishes();
        });
    }

    /** Main thread. The phone also rests while its TV is away: it may be in standby all night. */
    private void followWishes() {
        TvCameraSender s = sender;
        if (!cameraMode || s == null) return;
        tracker.followBat((tvWishes & LinkProtocol.WISH_BAT) != 0);
        tracker.rest((tvWishes & LinkProtocol.WISH_REST) != 0 || "lost".equals(s.state()));
    }

    /** Main thread. On every change, and twice a second (a camera that stops says nothing). */
    private void renderCameraPanel() {
        if (!cameraMode) return;
        long now = SystemClock.elapsedRealtime();
        CameraHealth.State camera = cameraHealth.state(now);
        boolean cameraOn = camera == CameraHealth.State.PLAYER
                || camera == CameraHealth.State.NOBODY;
        cameraPanel.showCamera(camera, cameraHealth.players(now),
                cameraHealth.message());
        TvCameraSender s = sender;
        String state = s == null ? "off" : s.state();
        String text = SenderWords.link(state, s == null ? "" : s.tvName(), cameraOn,
                BuildConfig.PRODUCT_NAME);
        String detail = !"connected".equals(state) || !cameraOn || !statsShown ? ""
                : String.format(Locale.ROOT, "%s · %s · %d moves/s sent", tracker.cameraName,
                        tracker.delegate.toUpperCase(Locale.ROOT), s.posesPerSecond());
        boolean choosing = SenderWords.choosing(state);
        if (choosing && !linkNote.isEmpty()) text = linkNote;
        cameraPanel.showLink(text, detail, choosing);
    }

    private void connectTyped(String address) {
        String typed = address.trim();
        String h = typed;
        int p = LinkProtocol.PORT;
        int colon = typed.lastIndexOf(':');
        if (colon > 0) {
            h = typed.substring(0, colon);
            try {
                p = Integer.parseInt(typed.substring(colon + 1));
            } catch (NumberFormatException e) {
                p = 0;
            }
        }
        if (!LinkPage.isPrivateIpv4(h) || !LinkPage.validPort(p)) {
            linkNote = "Type the address shown on the TV, like 192.168.1.23.";
            renderCameraPanel();
            return;
        }
        connectTo(h, p, null);
    }

    private void buildCameraPanel(FrameLayout root) {
        cameraPanel = new CameraPanel(this, cameraActions);
        cameraPanel.setVisibility(View.GONE);
        cameraPanel.setSafeEdges(0, 0, 0, 0);
        ViewCompat.setOnApplyWindowInsetsListener(cameraPanel, (v, all) -> {
            Insets hole = all.getInsets(WindowInsetsCompat.Type.displayCutout());
            cameraPanel.setSafeEdges(hole.left, hole.top, hole.right, hole.bottom);
            return all;
        });
        root.addView(cameraPanel, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    private void sendStatus(String json) {
        main.post(() -> {
            if (page != null) page.postMessage(json);
        });
    }

    // ---------------------------------------------------------------- remote keys

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int code = e.getKeyCode();
        // The camera screen and a notice have buttons of their own.
        if (cameraMode || web == null) return super.dispatchKeyEvent(e);
        boolean ok = code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_BUTTON_A;
        if (ok || remoteEnter(e)) {
            if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) {
                okTypes = web.isFocused() && web.onCheckIsTextEditor();
            }
            if (okTypes) return openKeyboard(e);
        }
        if (ok) {
            // TV remotes' OK button: the games listen for Enter.
            KeyEvent enter = new KeyEvent(e.getDownTime(), e.getEventTime(), e.getAction(),
                    KeyEvent.KEYCODE_ENTER, e.getRepeatCount(), e.getMetaState());
            return web.dispatchKeyEvent(enter);
        }
        if (code == KeyEvent.KEYCODE_MENU || code == KeyEvent.KEYCODE_INFO) {
            if (e.getAction() == KeyEvent.ACTION_UP) toggleOverlay();
            return true;
        }
        if (code == KeyEvent.KEYCODE_PROG_RED) {
            if (e.getAction() == KeyEvent.ACTION_UP) tracker.switchCamera();
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    /** The OK key of some TV boxes' remotes says Enter. So does a real keyboard, which has letters. */
    private static boolean remoteEnter(KeyEvent e) {
        InputDevice from = e.getKeyCode() == KeyEvent.KEYCODE_ENTER ? e.getDevice() : null;
        return from != null && !from.isVirtual()
                && from.getKeyboardType() != InputDevice.KEYBOARD_TYPE_ALPHABETIC;
    }

    /**
     * OK in a text field opens the keyboard, as everywhere on a TV. Enter would send the form. The
     * WebView does it by itself for the remote's own OK key, when the key comes up, and the page
     * hears nothing of it; asking Android too does no harm and helps where the WebView does not.
     */
    private boolean openKeyboard(KeyEvent e) {
        boolean used = web.dispatchKeyEvent(new KeyEvent(e.getDownTime(), e.getEventTime(),
                e.getAction(), KeyEvent.KEYCODE_DPAD_CENTER, e.getRepeatCount(), e.getMetaState()));
        if (e.getAction() == KeyEvent.ACTION_UP && !e.isCanceled()) {
            InputMethodManager keyboard = getSystemService(InputMethodManager.class);
            if (keyboard != null) keyboard.showSoftInput(web, 0);
        }
        return used;
    }

    // ---------------------------------------------------------------- overlay

    /**
     * Two things sit at the bottom left, never both. The test numbers, only when asked for (Menu
     * or Info on the remote, or a long press on a camera button) and remembered. Otherwise, on a
     * phone or tablet and only outside a game, the two camera buttons. A TV shows nothing.
     */
    private void buildOverlay(FrameLayout root) {
        statsShown = getSharedPreferences(PREFS, MODE_PRIVATE).getBoolean(SHOW_STATS, false);
        boolean hasCamera =
                getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY);
        overlayBox = new LinearLayout(this);
        overlayBox.setOrientation(LinearLayout.VERTICAL);
        overlayBox.setBackgroundColor(0xB0000000);
        int pad = dp(6);
        overlayBox.setPadding(pad, pad, pad, pad);
        overlay = new TextView(this);
        overlay.setTextColor(Color.WHITE);
        overlay.setTypeface(Typeface.MONOSPACE);
        overlay.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        overlayBox.addView(overlay);

        LinearLayout buttons = new LinearLayout(this);
        buttons.addView(smallButton("Hide", v -> toggleOverlay()));
        buttons.addView(smallButton("Camera", v -> tracker.switchCamera()));
        if (hasCamera) {
            buttons.addView(smallButton("TV camera", v -> enterCameraMode()));
        }
        overlayBox.addView(buttons);

        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM | Gravity.START);
        lp.setMargins(dp(8), dp(8), dp(8), dp(8));
        root.addView(overlayBox, lp);

        LinearLayout plain = new LinearLayout(this);
        if (hasCamera) {
            for (TextView b : new TextView[] {
                    smallButton("Use as TV camera", v -> enterCameraMode()),
                    smallButton("Switch camera", v -> tracker.switchCamera())}) {
                b.setOnLongClickListener(v -> {
                    toggleOverlay();
                    return true;
                });
                plain.addView(b);
            }
        }
        cameraButtons = plain;
        showOverlay();
        FrameLayout.LayoutParams tlp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM | Gravity.START);
        tlp.setMargins(dp(8), dp(8), dp(8), dp(8));
        root.addView(plain, tlp);
    }

    private TextView smallButton(String label, View.OnClickListener click) {
        TextView b = new TextView(this);
        b.setText(label);
        b.setTextColor(Color.WHITE);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        b.setBackgroundColor(0x80333333);
        b.setPadding(dp(10), dp(6), dp(10), dp(6));
        // Touch only: the remote's arrows must stay with the game.
        b.setFocusable(false);
        b.setOnClickListener(click);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, dp(4), dp(6), 0);
        b.setLayoutParams(lp);
        return b;
    }

    private void toggleOverlay() {
        statsShown = !statsShown;
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putBoolean(SHOW_STATS, statsShown).apply();
        if (statsShown) writeStats();
        showOverlay();
    }

    private void showOverlay() {
        overlayBox.setVisibility(statsShown ? View.VISIBLE : View.GONE);
        // While a game uses the camera nothing covers it, and they are not for visitors.
        boolean hidden = statsShown || startWanted || stay;
        cameraButtons.setVisibility(hidden ? View.GONE : View.VISIBLE);
    }

    private void refreshOverlay() {
        if (statsShown) writeStats();
        showOverlay();
        renderCameraPanel();
        tellHealth();
        main.postDelayed(this::refreshOverlay, 500);
    }

    private void writeStats() {
        long now = SystemClock.elapsedRealtime();
        PoseTracker t = tracker;
        StringBuilder sb = new StringBuilder();
        sb.append(String.format(Locale.ROOT, "poses/s %d   bodies %d   %s %dx%d%n",
                t.inference.perSecond(now), t.bodies, t.cameraName, t.frameWidth, t.frameHeight));
        sb.append(String.format(Locale.ROOT, "model %s  %.0f ms (p95 %.0f)  prep %.0f ms%n",
                t.delegate.toUpperCase(Locale.ROOT), t.inference.percentile(0.5),
                t.inference.percentile(0.95), t.prep.percentile(0.5)));
        if (t.gpuMedianMs > 0 || t.cpuMedianMs > 0 || !t.delegateNote.isEmpty()) {
            sb.append(String.format(Locale.ROOT, "GPU %s / CPU %s ms  %s%n",
                    ms(t.gpuMedianMs), ms(t.cpuMedianMs), t.delegateNote));
        }
        sb.append(String.format(Locale.ROOT, "camera->pose ready %.0f ms (p95 %.0f)  clock %s%n",
                t.readyAge.percentile(0.5), t.readyAge.percentile(0.95),
                t.clockSource.name().toLowerCase(Locale.ROOT)));
        DeviceHealth.Reading r = health();
        sb.append(String.format(Locale.ROOT, "camera %d fps (asked %s)  heat %d%s%n",
                r.cameraFps, t.steadyRate, r.thermal, r.dark ? "  dark room" : ""));
        if (t.batOn()) {
            sb.append(String.format(Locale.ROOT, "bat search %.1f ms%n",
                    t.batSearch.percentile(0.5)));
        }
        boolean fresh = now - lastReportMs < 3000;
        if (fresh) {
            sb.append(String.format(Locale.ROOT,
                    "camera->game %s ms (p95 %s)  game %d fps  page %d poses/s",
                    delayP50 < 0 ? "-" : String.valueOf(delayP50),
                    delayP95 < 0 ? "-" : String.valueOf(delayP95), gameFps, gameHz));
            if (clockMisses > 0) sb.append("  clock misses ").append(clockMisses);
        } else {
            sb.append("game: not tracking (open a game)");
        }
        if (bridgeDrops > 0) sb.append("\nposes replaced before the page read them ").append(bridgeDrops);
        PhoneCameraHost h = host;
        if (h != null) {
            sb.append(String.format(Locale.ROOT, "%nphone camera %s %s  poses/s %d  clock %+d ms  rtt %d ms",
                    h.state(), h.phoneName(), h.posesPerSecond(),
                    h.clockOffsetMs(), h.roundTripMs()));
        }
        overlay.setText(sb);
    }

    private static String ms(double v) {
        return v > 0 ? String.format(Locale.ROOT, "%.0f", v) : "-";
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private void hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat c =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
    }
}
