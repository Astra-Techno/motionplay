package com.astratechno.motionplay;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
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

import java.util.Collections;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicReference;

/**
 * MotionPlay for Android: the web games, bundled in the APK, run in a WebView; the body is
 * tracked natively (PoseTracker) and each pose goes to the page as a message. A debug
 * overlay shows poses per second, model time and camera-to-game delay.
 *
 * Remote: arrows move, OK presses Enter, Back goes back, Menu or Info shows/hides the
 * overlay, the red key (or the overlay's Camera button) switches camera.
 */
public class MainActivity extends ComponentActivity implements PoseTracker.Listener {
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
    private boolean startWanted;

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
                if (web.canGoBack()) web.goBack();
                else finish();
            }
        });

        if (savedInstanceState == null) web.loadUrl(ORIGIN + "/");
        else web.restoreState(savedInstanceState);
        web.requestFocus();
        main.postDelayed(this::refreshOverlay, 500);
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
                case "photo":
                    page = reply;
                    if (tracker.isRunning()) tracker.requestPhoto(m.optInt("id"));
                    else sendToPage(PoseJson.photo(m.optInt("id"), null));
                    break;
                case "start":
                    page = reply;
                    startWanted = true;
                    startTracking();
                    break;
                case "stop":
                    startWanted = false;
                    tracker.stop();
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
    public void onPose(String json) {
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
        sendStatus(json);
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
        overlay.setText(sb);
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
