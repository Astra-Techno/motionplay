package com.astratechno.motionplay;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.text.InputType;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.ScrollView;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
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
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicReference;

/**
 * MotionPlay for Android: the web games, bundled in the APK, run in a WebView; the body is
 * tracked natively (PoseTracker) and each pose goes to the page as a message. A debug
 * overlay shows poses per second, model time and camera-to-game delay.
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

    private WebView web;
    private TextView overlay;
    private LinearLayout overlayBox;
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

    // TV side: a phone as the camera.
    private PhoneCameraHost host;
    private WifiManager.MulticastLock multicastLock;
    private String phoneNote = "";
    // Phone side: camera mode for a TV.
    private TvCameraSender sender;
    private volatile boolean cameraMode;
    private FrameLayout cameraPanel;
    private TextView panelState;
    private TextView panelDetail;
    private LinearLayout panelTvs;
    private LinearLayout panelFind;
    private EditText panelAddress;
    private String cameraError = "";

    // Numbers the page reports (main thread).
    private int gameFps = -1;
    private int gameHz = -1;
    private int delayP50 = -1;
    private int delayP95 = -1;
    private int clockMisses;
    private long lastReportMs;

    private final ActivityResultLauncher<String> cameraPermission =
            registerForActivityResult(new ActivityResultContracts.RequestPermission(), granted -> {
                if (granted) {
                    if (startWanted) tracker.start();
                } else {
                    sendStatus(PoseJson.status("error", "permission_denied",
                            "MotionPlay needs the camera to see your moves.", null));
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

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        tracker = new PoseTracker(this, this, this);
        voice = new Voice(this, main, this::sendToPage);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        buildOverlay(root);
        buildCameraPanel(root);
        setContentView(root);
        hideSystemBars();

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
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                request.deny(); // the app owns the camera; the page never opens it
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.d(TAG, "page: " + m.message());
                return true;
            }
        });

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "MotionPlayNative",
                    Collections.singleton(ORIGIN), this::onPageMessage);
        } else {
            Log.e(TAG, "This WebView is too old for native tracking; update Android System WebView.");
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (cameraMode) leaveCameraMode();
                else if (web.canGoBack()) web.goBack();
                else finish();
            }
        });

        if (savedInstanceState == null) web.loadUrl(ORIGIN + "/");
        else web.restoreState(savedInstanceState);
        web.requestFocus();
        main.postDelayed(this::refreshOverlay, 500);

        // A TV has no camera: be ready for a phone right away, so a phone can find it.
        if (!getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) startHost();
        handleIntent(getIntent());
    }

    @Override
    protected void onNewIntent(@NonNull Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    /** motionplay://link?h=192.168.1.23&p=47821 from the TV's QR code page: camera mode. */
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
        if (LinkPage.isPrivateIpv4(h) && LinkPage.validPort(p)) enterCameraMode(h, p);
        else enterCameraMode(null, 0);
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemBars();
        web.onResume();
    }

    @Override
    protected void onPause() {
        voice.hush();
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        stopSender();
        if (host != null) {
            PhoneCameraHost h = host;
            host = null;
            new Thread(h::stop).start(); // says goodbye to the phone off the main thread
        }
        if (multicastLock != null && multicastLock.isHeld()) multicastLock.release();
        tracker.release();
        voice.release();
        web.destroy();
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
                    voice.announce();
                    break;
                case "say":
                    page = reply;
                    voice.say(m.optInt("id"), m.optString("text"));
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
                    startHost();
                    sendLinkState();
                    break;
                case "linkState":
                    page = reply;
                    sendLinkState(); // only when this device waits for a phone
                    break;
                case "tvCamera":
                    enterCameraMode(null, 0);
                    break;
                case "photo":
                    page = reply;
                    if (tracker.isRunning() && !cameraMode) tracker.requestPhoto(m.optInt("id"));
                    else sendToPage(PoseJson.photo(m.optInt("id"), null));
                    break;
                case "start":
                    page = reply;
                    startWanted = true;
                    if (cameraMode) break; // the camera works for the TV now
                    if (usingPhone()) {
                        tracker.stop();
                        sendStatus(PoseJson.status("running", null, null, "phone"));
                    } else {
                        startTracking();
                    }
                    break;
                case "stop":
                    startWanted = false;
                    if (!cameraMode) tracker.stop();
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

    private void startTracking() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
                == PackageManager.PERMISSION_GRANTED) {
            tracker.start();
        } else {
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
        host = new PhoneCameraHost(deviceName(), getPackageName(), this);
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
        String url = address == null ? null : LinkPage.pageUrl(address, h.pagePort());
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

    private String deviceName() {
        String name = null;
        try {
            name = Settings.Global.getString(getContentResolver(), Settings.Global.DEVICE_NAME);
        } catch (Exception ignored) {
            // not on every device
        }
        if (name == null || name.trim().isEmpty()) name = Build.MODEL;
        return name == null ? "MotionPlay" : name.trim();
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

    private void enterCameraMode(String tvHost, int tvPort) {
        if (!cameraMode) {
            cameraMode = true;
            cameraError = "";
            web.onPause();
            cameraPanel.setVisibility(View.VISIBLE);
            sender = new TvCameraSender(deviceName(), this);
            try {
                sender.start();
            } catch (Exception e) {
                Log.w(TAG, "camera mode could not start", e);
                sender = null;
                panelState.setText("This phone could not use the Wi-Fi. Check it is on, then try again.");
                return;
            }
            tracker.stop();
            startTracking();
        }
        TvCameraSender s = sender;
        if (s == null) return;
        if (tvHost != null) s.connect(tvHost, tvPort);
        renderCameraPanel();
    }

    private void leaveCameraMode() {
        if (!cameraMode) return;
        cameraMode = false;
        stopSender();
        tracker.stop();
        cameraPanel.setVisibility(View.GONE);
        web.onResume();
        web.requestFocus();
        if (startWanted) startTracking(); // a game was open on this phone
    }

    private void stopSender() {
        TvCameraSender s = sender;
        sender = null;
        if (s != null) new Thread(s::stop).start();
    }

    /** The phone's own camera or model failed: show it, and tell the TV. */
    private void cameraStatus(String json) {
        try {
            JSONObject m = new JSONObject(json);
            if (!"error".equals(m.optString("state"))) return;
            String message = m.optString("message", "The camera could not start.");
            String code = m.optString("code", "tracking_failed");
            main.post(() -> {
                cameraError = message;
                renderCameraPanel();
            });
            TvCameraSender s = sender;
            if (s != null) new Thread(() -> s.sendStatus(code, "Phone: " + message)).start();
        } catch (Exception ignored) {
            // not a status we know
        }
    }

    @Override
    public void onTvsFound(List<TvCameraSender.Tv> tvs) {
        main.post(() -> {
            if (!cameraMode || panelTvs == null) return;
            panelTvs.removeAllViews();
            for (TvCameraSender.Tv tv : tvs) {
                TextView b = bigButton("Use with " + (tv.name.isEmpty() ? tv.host : tv.name),
                        v -> enterCameraMode(tv.host, tv.port));
                panelTvs.addView(b);
            }
            // One TV on the Wi-Fi: no need to ask which.
            TvCameraSender s = sender;
            if (tvs.size() == 1 && s != null && "searching".equals(s.state())) {
                enterCameraMode(tvs.get(0).host, tvs.get(0).port);
            }
        });
    }

    @Override
    public void onSenderState(String state, String tvName) {
        main.post(this::renderCameraPanel);
    }

    private void renderCameraPanel() {
        TvCameraSender s = sender;
        if (!cameraMode || panelState == null) return;
        String state = s == null ? "searching" : s.state();
        String tv = s == null || s.tvName().isEmpty() ? "the TV" : s.tvName();
        String text;
        switch (state) {
            case "connecting":
                text = "Connecting to the TV…";
                break;
            case "connected":
                text = "Sending your moves to " + tv + ". Keep this screen open.";
                break;
            case "lost":
                text = "Lost " + tv + ". Keep MotionPlay open on the TV and both on the same Wi-Fi. "
                        + "Trying again…";
                break;
            default:
                text = "Looking for MotionPlay on a TV on this Wi-Fi…";
        }
        if (!cameraError.isEmpty()) text = cameraError;
        panelState.setText(text);
        boolean searching = "searching".equals(state);
        panelFind.setVisibility(searching ? View.VISIBLE : View.GONE);
        panelTvs.setVisibility(searching ? View.VISIBLE : View.GONE);
    }

    private void connectTyped() {
        String typed = panelAddress.getText().toString().trim();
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
            panelState.setText("Type the address shown on the TV, like 192.168.1.23.");
            return;
        }
        enterCameraMode(h, p);
    }

    private void buildCameraPanel(FrameLayout root) {
        cameraPanel = new FrameLayout(this);
        cameraPanel.setBackgroundColor(0xFF10152B);
        cameraPanel.setVisibility(View.GONE);
        ScrollView scroll = new ScrollView(this);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        int pad = dp(20);
        col.setPadding(pad, pad, pad, pad);

        TextView title = text("Camera for a TV", 24, true);
        col.addView(title);
        panelState = text("", 20, true);
        panelState.setTextColor(0xFFFFCF3F);
        col.addView(panelState);
        panelDetail = text("", 15, false);
        col.addView(panelDetail);
        col.addView(text("Stand this phone sideways near the TV, front camera facing the players, "
                + "2 to 3 metres away. The video stays on this phone; only the moves go to the TV.",
                15, false));

        panelTvs = new LinearLayout(this);
        panelTvs.setOrientation(LinearLayout.VERTICAL);
        panelTvs.setGravity(Gravity.CENTER_HORIZONTAL);
        col.addView(panelTvs);

        panelFind = new LinearLayout(this);
        panelFind.setOrientation(LinearLayout.HORIZONTAL);
        panelFind.setGravity(Gravity.CENTER);
        panelAddress = new EditText(this);
        panelAddress.setHint("TV address, like 192.168.1.23");
        panelAddress.setHintTextColor(0x99FFFFFF);
        panelAddress.setTextColor(Color.WHITE);
        panelAddress.setSingleLine(true);
        panelAddress.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        panelAddress.setImeOptions(EditorInfo.IME_ACTION_GO);
        panelAddress.setOnEditorActionListener((v, action, e) -> {
            connectTyped();
            return true;
        });
        panelFind.addView(panelAddress, new LinearLayout.LayoutParams(dp(260),
                LinearLayout.LayoutParams.WRAP_CONTENT));
        panelFind.addView(bigButton("Connect", v -> connectTyped()));
        col.addView(panelFind);

        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER);
        row.addView(bigButton("Switch camera", v -> tracker.switchCamera()));
        row.addView(bigButton("Stop", v -> leaveCameraMode()));
        col.addView(row);

        scroll.addView(col);
        cameraPanel.addView(scroll, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        root.addView(cameraPanel, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    private TextView text(String s, int sp, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextColor(Color.WHITE);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setPadding(0, dp(6), 0, dp(6));
        return t;
    }

    private TextView bigButton(String label, View.OnClickListener click) {
        TextView b = new TextView(this);
        b.setText(label);
        b.setTextColor(0xFF10152B);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setBackgroundColor(0xFFFFCF3F);
        b.setPadding(dp(18), dp(12), dp(18), dp(12));
        b.setFocusable(true);
        b.setClickable(true);
        b.setOnClickListener(click);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(dp(6), dp(8), dp(6), dp(8));
        b.setLayoutParams(lp);
        return b;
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
        if (cameraMode) return super.dispatchKeyEvent(e); // the camera screen's own buttons
        if (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_BUTTON_A) {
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

    // ---------------------------------------------------------------- overlay

    private void buildOverlay(FrameLayout root) {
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
        if (getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) {
            buttons.addView(smallButton("TV camera", v -> enterCameraMode(null, 0)));
        }
        overlayBox.addView(buttons);

        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM | Gravity.START);
        lp.setMargins(dp(8), dp(8), dp(8), dp(8));
        root.addView(overlayBox, lp);

        // A small tab to bring the overlay back by touch.
        TextView tab = smallButton("Stats", v -> toggleOverlay());
        tab.setTag("tab");
        tab.setVisibility(View.GONE);
        FrameLayout.LayoutParams tlp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM | Gravity.START);
        tlp.setMargins(dp(8), dp(8), dp(8), dp(8));
        root.addView(tab, tlp);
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
        boolean show = overlayBox.getVisibility() != View.VISIBLE;
        overlayBox.setVisibility(show ? View.VISIBLE : View.GONE);
        View tab = ((View) overlayBox.getParent()).findViewWithTag("tab");
        if (tab != null) tab.setVisibility(show ? View.GONE : View.VISIBLE);
    }

    private void refreshOverlay() {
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
                    h.state(), h.phoneName(), h.poses.perSecond(System.currentTimeMillis()),
                    h.clockOffsetMs(), h.roundTripMs()));
        }
        overlay.setText(sb);
        TvCameraSender s = sender;
        if (cameraMode && s != null && panelDetail != null) {
            panelDetail.setText(String.format(Locale.ROOT,
                    "%s · %s · %d players seen · %d moves/s sent",
                    t.cameraName, t.delegate.toUpperCase(Locale.ROOT), t.bodies,
                    s.sent.perSecond(System.currentTimeMillis())));
        }
        main.postDelayed(this::refreshOverlay, 500);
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
