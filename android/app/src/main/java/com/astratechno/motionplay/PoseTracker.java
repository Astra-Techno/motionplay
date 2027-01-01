package com.astratechno.motionplay;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Matrix;
import android.hardware.camera2.CameraCaptureSession;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.hardware.camera2.CaptureRequest;
import android.hardware.camera2.TotalCaptureResult;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Base64;
import android.util.Log;
import android.util.Range;
import android.util.Size;
import android.view.Display;

import androidx.annotation.NonNull;
import androidx.camera.camera2.interop.Camera2CameraControl;
import androidx.camera.camera2.interop.Camera2CameraInfo;
import androidx.camera.camera2.interop.Camera2Interop;
import androidx.camera.camera2.interop.CaptureRequestOptions;
import androidx.camera.core.Camera;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.core.resolutionselector.ResolutionStrategy;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.core.content.ContextCompat;
import androidx.lifecycle.LifecycleOwner;

import com.google.common.util.concurrent.ListenableFuture;
import com.google.mediapipe.framework.image.BitmapImageBuilder;
import com.google.mediapipe.framework.image.MPImage;
import com.google.mediapipe.tasks.components.containers.Landmark;
import com.google.mediapipe.tasks.components.containers.NormalizedLandmark;
import com.google.mediapipe.tasks.core.BaseOptions;
import com.google.mediapipe.tasks.core.Delegate;
import com.google.mediapipe.tasks.vision.core.RunningMode;
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker;
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarkerResult;

import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Camera (CameraX) -> MediaPipe Pose Landmarker on the device's GPU or CPU -> pose messages.
 * Video never leaves the device. The newest frame wins: frames that arrive while the model
 * is busy are skipped (STRATEGY_KEEP_ONLY_LATEST), so delay does not pile up.
 *
 * Starts on the GPU; after a warm-up it times the GPU, then the CPU, and keeps the faster
 * one (DelegateChoice). All model work runs on one background thread.
 */
final class PoseTracker {
    interface Listener {
        /** One tracked camera frame, with or without a body (on the tracking thread). */
        void onPose(PoseFrame frame);
        /**
         * The upright picture that frame was tracked in, right after onPose (on the tracking
         * thread, so return at once). It is never changed or reused. mirror: the camera faces
         * the players, so show it like a mirror.
         */
        void onPicture(Bitmap picture, PoseFrame frame, boolean mirror);
        /** A status message for the page (on the tracking thread or the main thread). */
        void onStatus(String json);
        /** A photo message for the page (on the tracking thread). */
        void onPhoto(String json);
    }

    static final String MODEL = "models/pose_landmarker_lite.task";
    // Same settings as the web tracker (packages/motion-core/src/config.ts).
    static final int NUM_POSES = 2;
    static final float MIN_CONFIDENCE = 0.3f;
    /** The profile "high accuracy": unsure bodies are left out. */
    static final float SURE_CONFIDENCE = 0.5f;
    /** The profile "low device": an even 15 or so readings a second leave room for the game. */
    static final long LIGHT_GAP_MS = 62;

    private static final String TAG = "MotionPlayPose";
    private static final int WARM_UP = 10;
    private static final int MEASURE = 30;
    /** The small picture: often enough to place the phone by, and cheap. */
    private static final long VIEW_EVERY_MS = 350;
    private static final int VIEW_SIDE = 240;
    /** How often the picture's brightness and the device's heat are looked at. */
    private static final long HEALTH_EVERY_MS = 500;
    /** Minimum interval between solo torso-colour samples (2+ bodies sample every frame). */
    private static final long APPEARANCE_SOLO_MS = 100;
    private long appearanceMs = -APPEARANCE_SOLO_MS;
    private static final String PREFS = "motionplay";

    private enum Phase { GPU_WARM, GPU_MEASURE, CPU_WARM, CPU_MEASURE, DONE }

    private final Context context;
    private final LifecycleOwner owner;
    private final Listener listener;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    // Read by the overlay on the main thread.
    final DeviceHealth health = new DeviceHealth();
    final RollingStats inference = new RollingStats(90);
    final RollingStats prep = new RollingStats(90);
    final RollingStats readyAge = new RollingStats(90);
    volatile String delegate = "-";
    volatile String delegateNote = "";
    volatile double gpuMedianMs = -1;
    volatile double cpuMedianMs = -1;
    volatile int frameWidth;
    volatile int frameHeight;
    volatile String cameraName = "-";
    volatile CaptureClock.Source clockSource = CaptureClock.Source.ARRIVAL;
    volatile int bodies;
    /** A photo the page asked for (its id), taken from the next tracked frame; 0 = none. */
    private volatile int photoWanted;
    /** The page shows a small camera picture now. */
    private volatile boolean view;
    /** Its long side in pixels, and how often it is wanted. */
    private volatile int viewSide = VIEW_SIDE;
    private volatile long viewEveryMs = VIEW_EVERY_MS;
    /** Tracking thread. When the last small picture went out. */
    private long viewMs;
    /** Makes the page's pictures beside the tracking, one at a time: moves come first. */
    private final ExecutorService painter = Executors.newSingleThreadExecutor();
    private final AtomicBoolean painting = new AtomicBoolean();
    /** A game with a bat is on: look for what the players hold in every picture. */
    private volatile boolean bat;
    /** Nobody uses the moves now (a phone whose TV is in the menu): look only now and then. */
    private volatile boolean rest;
    /** The least time between two readings in the profile in use. */
    private volatile long profileGapMs;
    private static final long REST_GAP_MS = 500;
    final RollingStats batSearch = new RollingStats(90);
    /** The picture rate asked for, for the overlay. */
    volatile String steadyRate = "-";

    private final DisplayManager displays;
    /**
     * Turning the device from one landscape side to the other neither restarts the activity
     * nor changes its configuration, so the camera must be told, or its picture is upside down.
     */
    private final DisplayManager.DisplayListener displayListener =
            new DisplayManager.DisplayListener() {
                @Override
                public void onDisplayAdded(int id) {
                }

                @Override
                public void onDisplayRemoved(int id) {
                }

                @Override
                public void onDisplayChanged(int id) {
                    if (id == Display.DEFAULT_DISPLAY) followDisplayRotation();
                }
            };
    /** Main thread. The open camera, or null. */
    private Camera camera;
    /** Main thread. The camera stream in use, or null before the first start. */
    private ImageAnalysis analysis;

    private ProcessCameraProvider provider;
    private final List<CameraSelector> cameras = new ArrayList<>();
    private final List<String> cameraNames = new ArrayList<>();
    private int cameraIndex;
    private volatile boolean running;
    /** Main thread. Counts starts and stops: an answer to an earlier start comes too late. */
    private int startCount;

    // Tracking thread only.
    private int poses = NUM_POSES;
    private float confidence = MIN_CONFIDENCE;
    private PoseLandmarker gpu;
    private PoseLandmarker cpu;
    private PoseLandmarker active;
    private Phase phase = Phase.DONE;
    private int phaseFrames;
    private final BatFinder finder = new BatFinder();
    private boolean batWas;
    /** Another view since the last picture: the room behind the bat is learned again. */
    private final AtomicBoolean newView = new AtomicBoolean();
    private int darkLooks;
    private final int[] row = new int[32];
    private long healthMs;
    /** The next picture for the model is due (only a hot device leaves any out). */
    private long dueMs;
    private final RollingStats gpuTimes = new RollingStats(MEASURE);
    private final RollingStats cpuTimes = new RollingStats(MEASURE);
    private long lastTimestampMs = -1;
    private long seq;
    private boolean modelReady;
    /** Any thread. No timing before this; a page that went away cannot hold it up for long. */
    private volatile long busyUntilMs;
    private static final long PAGE_BUSY_MOST_MS = 15_000;

    PoseTracker(Context context, LifecycleOwner owner, Listener listener) {
        this.context = context.getApplicationContext();
        this.owner = owner;
        this.listener = listener;
        displays = this.context.getSystemService(DisplayManager.class);
        displays.registerDisplayListener(displayListener, new Handler(Looper.getMainLooper()));
    }

    /** Main thread. Later frames report how to turn them upright for the screen as it is now. */
    private void followDisplayRotation() {
        Display display = displays.getDisplay(Display.DEFAULT_DISPLAY);
        if (analysis != null && display != null) analysis.setTargetRotation(display.getRotation());
    }

    /** Main thread. Opens the camera and loads the model (once). */
    void start() {
        if (running) return;
        running = true;
        int mine = ++startCount;
        listener.onStatus(PoseJson.status("starting", null, null, null));
        worker.execute(this::loadModel);
        ListenableFuture<ProcessCameraProvider> future = ProcessCameraProvider.getInstance(context);
        future.addListener(() -> {
            if (mine != startCount) return; // stopped since, and perhaps started again
            try {
                provider = future.get();
                findCameras();
                if (cameras.isEmpty()) {
                    running = false;
                    listener.onStatus(PoseJson.status("error", "no_camera",
                            "This device has no camera the app can use.", null));
                    return;
                }
                bind();
            } catch (Exception e) {
                Log.e(TAG, "camera failed", e);
                running = false;
                // A cheap box may claim a camera it does not have; the camera part then fails.
                boolean none = !cameraThere(context);
                listener.onStatus(none
                        ? PoseJson.status("error", "no_camera",
                                "This device has no camera the app can use.", null)
                        : PoseJson.status("error", "tracking_failed",
                                "The camera could not be opened.", null));
            }
        }, ContextCompat.getMainExecutor(context));
    }

    /** Any thread. Loads the model with the camera closed, so the first game finds it ready. */
    void warm() {
        if (worker.isShutdown()) return;
        worker.execute(() -> {
            if (!modelReady) loadModel();
        });
    }

    /**
     * Any thread. The page builds a scene now, which slows the graphics chip and the processor by
     * turns: timing the model on both would pick the wrong one, and keep it.
     */
    void pageBusy(boolean on) {
        busyUntilMs = on ? SystemClock.elapsedRealtime() + PAGE_BUSY_MOST_MS : 0;
    }

    /** Main thread. Closes the camera; the model stays loaded for the next game. */
    void stop() {
        running = false;
        startCount++;
        int unanswered = photoWanted;
        photoWanted = 0; // the next game's first picture is not the answer to this
        if (unanswered != 0) listener.onPhoto(PoseJson.photo(unanswered, null));
        if (provider != null) provider.unbindAll();
        camera = null;
    }

    /** Whether a camera is really there; asks for no permission. */
    static boolean cameraThere(Context context) {
        try {
            CameraManager manager = context.getSystemService(CameraManager.class);
            return manager != null && manager.getCameraIdList().length > 0;
        } catch (Exception e) {
            Log.w(TAG, "no list of cameras", e);
            return false;
        }
    }

    /** Any thread. Two pictures a second are enough for now, or all of them again. */
    void rest(boolean on) {
        rest = on;
    }

    /** Main thread. Next camera (external, front, back), if there is more than one. */
    void switchCamera() {
        if (cameras.size() < 2) return;
        cameraIndex = (cameraIndex + 1) % cameras.size();
        if (running && provider != null) bind();
    }

    /** Main thread. Also find the bat or stick in the players' hands, or stop doing so. */
    void followBat(boolean on) {
        if (bat == on) return;
        bat = on;
        askRate();
    }

    /**
     * Any thread. How many people to look for. While one is missing the model searches the whole
     * picture for them every time, which takes as long as following the one who is there: a device
     * that falls behind is about twice as quick with one. The model is loaded and timed again.
     */
    void lookFor(int people) {
        int n = Math.max(1, Math.min(NUM_POSES, people));
        if (worker.isShutdown()) return;
        worker.execute(() -> {
            if (poses == n) return;
            poses = n;
            loadAgain();
        });
    }

    static float confidenceFor(String profile) {
        return "high_accuracy".equals(profile) ? SURE_CONFIDENCE : MIN_CONFIDENCE;
    }

    static long gapFor(String profile) {
        return "low_device".equals(profile) ? LIGHT_GAP_MS : 0;
    }

    /**
     * Any thread. How the page wants the tracking (motion-core's trackingProfile.ts). Most of a
     * profile is the page's own work; here it is how sure the model must be, and how often it
     * looks. A name from a newer page counts as balanced.
     */
    void useProfile(String profile) {
        profileGapMs = gapFor(profile);
        float sure = confidenceFor(profile);
        if (worker.isShutdown()) return;
        worker.execute(() -> {
            if (confidence == sure) return;
            confidence = sure;
            loadAgain();
        });
    }

    /** Tracking thread. The model with other settings; one that was never loaded comes later. */
    private void loadAgain() {
        if (!modelReady) return;
        closeModel(gpu);
        closeModel(cpu);
        gpu = cpu = active = null;
        modelReady = false;
        lastTimestampMs = -1;
        loadModel();
    }

    boolean batOn() {
        return bat;
    }

    /**
     * Main thread. In a dim room a camera left alone slows down to a few long pictures a second,
     * and a jump or a swing is over between two of them. So at least 15 are asked for in every
     * game, and a steady rate while a bat is followed.
     */
    @SuppressWarnings("UnsafeOptInUsageError")
    private void askRate() {
        Camera c = camera;
        steadyRate = "-";
        if (c == null) return;
        try {
            Camera2CameraControl control = Camera2CameraControl.from(c.getCameraControl());
            Range<Integer>[] offered = Camera2CameraInfo.from(c.getCameraInfo())
                    .getCameraCharacteristic(
                            CameraCharacteristics.CONTROL_AE_AVAILABLE_TARGET_FPS_RANGES);
            if (offered == null) {
                control.clearCaptureRequestOptions();
                return;
            }
            int[][] ranges = new int[offered.length][];
            for (int i = 0; i < ranges.length; i++) {
                ranges[i] = new int[] {offered[i].getLower(), offered[i].getUpper()};
            }
            int[] best = bat ? FpsChoice.steady(ranges) : FpsChoice.flowing(ranges);
            if (best == null) {
                control.clearCaptureRequestOptions();
                return;
            }
            control.setCaptureRequestOptions(new CaptureRequestOptions.Builder()
                    .setCaptureRequestOption(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE,
                            new Range<>(best[0], best[1]))
                    .build());
            steadyRate = best[0] + "-" + best[1];
        } catch (Exception e) {
            Log.w(TAG, "the camera keeps its own rate", e);
        }
    }

    /** Main thread. The room is too dark for short pictures: slow ones are better than black. */
    @SuppressWarnings("UnsafeOptInUsageError")
    private void ownRate() {
        steadyRate = "too dark";
        if (camera == null) return;
        try {
            Camera2CameraControl.from(camera.getCameraControl()).clearCaptureRequestOptions();
        } catch (Exception e) {
            Log.w(TAG, "the camera keeps its rate", e);
        }
    }

    boolean hasSeveralCameras() {
        return cameras.size() > 1;
    }

    void release() {
        displays.unregisterDisplayListener(displayListener);
        stop();
        worker.execute(() -> {
            closeModel(gpu);
            closeModel(cpu);
            gpu = cpu = active = null;
        });
        worker.shutdown();
        painter.shutdown();
    }

    private void findCameras() throws Exception {
        if (!cameras.isEmpty()) return;
        // A USB camera first (the TV box), then the selfie camera (a phone facing the player).
        @SuppressWarnings("UnsafeOptInUsageError")
        CameraSelector external = new CameraSelector.Builder()
                .requireLensFacing(CameraSelector.LENS_FACING_EXTERNAL).build();
        addCamera(external, "USB camera");
        addCamera(CameraSelector.DEFAULT_FRONT_CAMERA, "front camera");
        addCamera(CameraSelector.DEFAULT_BACK_CAMERA, "back camera");
    }

    private void addCamera(CameraSelector selector, String name) {
        try {
            if (provider.hasCamera(selector)) {
                cameras.add(selector);
                cameraNames.add(name);
            }
        } catch (Exception ignored) {
            // hasCamera throws for lens types this device does not know
        }
    }

    private void bind() {
        provider.unbindAll();
        ResolutionSelector resolution = new ResolutionSelector.Builder()
                .setResolutionStrategy(new ResolutionStrategy(new Size(640, 480),
                        ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER))
                .build();
        ImageAnalysis.Builder builder = new ImageAnalysis.Builder();
        countPictures(builder);
        analysis = builder
                .setResolutionSelector(resolution)
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                .build();
        followDisplayRotation();
        cameraName = cameraNames.get(cameraIndex);
        boolean mirror = cameras.get(cameraIndex) != CameraSelector.DEFAULT_BACK_CAMERA;
        analysis.setAnalyzer(worker, image -> analyze(image, mirror));
        camera = provider.bindToLifecycle(owner, cameras.get(cameraIndex), analysis);
        newView.set(true);
        health.restart();
        askRate();
    }

    /** What the sensor really gives, also when the model is too slow to take all of it. */
    @SuppressWarnings("UnsafeOptInUsageError")
    private void countPictures(ImageAnalysis.Builder builder) {
        try {
            new Camera2Interop.Extender<>(builder).setSessionCaptureCallback(
                    new CameraCaptureSession.CaptureCallback() {
                        @Override
                        public void onCaptureCompleted(@NonNull CameraCaptureSession session,
                                @NonNull CaptureRequest request,
                                @NonNull TotalCaptureResult result) {
                            health.picture(SystemClock.elapsedRealtime());
                        }
                    });
        } catch (RuntimeException e) {
            Log.w(TAG, "pictures are not counted", e); // the number is only information
        }
    }

    // ---------------------------------------------------------------- tracking thread

    private void loadModel() {
        if (modelReady) {
            listener.onStatus(PoseJson.status("running", null, null, delegate));
            return;
        }
        if ("cpu".equals(remembered())) {
            try {
                cpu = createLandmarker(Delegate.CPU);
                active = cpu;
                delegate = "cpu";
                ready("remembered");
                return;
            } catch (Throwable e) {
                Log.w(TAG, "CPU model failed, measuring again", e);
                cpu = null;
            }
        }
        try {
            gpu = createLandmarker(Delegate.GPU);
            active = gpu;
            if ("gpu".equals(remembered())) {
                delegate = "gpu";
                ready("remembered");
                return;
            }
            delegate = "gpu";
            next(Phase.GPU_WARM);
            delegateNote = "measuring";
        } catch (Throwable e) {
            Log.w(TAG, "GPU model failed, using the CPU", e);
            gpu = null;
            try {
                cpu = createLandmarker(Delegate.CPU);
            } catch (Throwable e2) {
                Log.e(TAG, "CPU model failed", e2);
                listener.onStatus(PoseJson.status("error", "model_load_failed",
                        "The body-tracking model could not be loaded.", null));
                return;
            }
            active = cpu;
            delegate = "cpu";
            delegateNote = "GPU failed";
            phase = Phase.DONE;
        }
        modelReady = true;
        listener.onStatus(PoseJson.status("running", null, null, delegate));
    }

    /** Nothing left to measure. */
    private void ready(String note) {
        delegateNote = note;
        next(Phase.DONE);
        modelReady = true;
        listener.onStatus(PoseJson.status("running", null, null, delegate));
    }

    /** What an earlier start measured with this install, or null. */
    private String remembered() {
        return DelegateChoice.remembered(
                prefs().getString("delegate." + poses, null), build(), poses);
    }

    private void remember() {
        prefs().edit().putString("delegate." + poses,
                DelegateChoice.keep(build(), poses, delegate)).apply();
    }

    private SharedPreferences prefs() {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Another Android version or another build of this app is measured again. */
    private String build() {
        long installed = 0;
        try {
            installed = context.getPackageManager()
                    .getPackageInfo(context.getPackageName(), 0).lastUpdateTime;
        } catch (Exception ignored) {
            // our own package is always there
        }
        return Build.FINGERPRINT + "/" + installed;
    }

    private PoseLandmarker createLandmarker(Delegate d) {
        BaseOptions base = BaseOptions.builder()
                .setModelAssetPath(MODEL)
                .setDelegate(d)
                .build();
        PoseLandmarker.PoseLandmarkerOptions options =
                PoseLandmarker.PoseLandmarkerOptions.builder()
                        .setBaseOptions(base)
                        .setRunningMode(RunningMode.VIDEO)
                        .setNumPoses(poses)
                        .setMinPoseDetectionConfidence(confidence)
                        .setMinPosePresenceConfidence(confidence)
                        .setMinTrackingConfidence(confidence)
                        .setOutputSegmentationMasks(false)
                        .build();
        return PoseLandmarker.createFromOptions(context, options);
    }

    private static void closeModel(PoseLandmarker m) {
        try {
            if (m != null) m.close();
        } catch (Throwable ignored) {
            // closing a broken model must not stop the app
        }
    }

    private void analyze(@NonNull ImageProxy image, boolean mirror) {
        try {
            if (!running || active == null) return;
            long gap = rest ? REST_GAP_MS : Math.max(profileGapMs, health.leastGapMs());
            long arrivedMs = SystemClock.elapsedRealtime();
            if (gap > 0 && arrivedMs < dueMs) return; // hot, or resting: an even, lower rate
            dueMs = Math.max(dueMs, arrivedMs - gap) + gap;
            CaptureClock.Capture capture = CaptureClock.capture(
                    image.getImageInfo().getTimestamp(),
                    SystemClock.elapsedRealtimeNanos(),
                    System.nanoTime(),
                    System.currentTimeMillis());
            clockSource = capture.source;
            long t0 = SystemClock.elapsedRealtimeNanos();
            Bitmap bitmap = upright(image.toBitmap(), image.getImageInfo().getRotationDegrees());
            MPImage mp = new BitmapImageBuilder(bitmap).build();
            long t1 = SystemClock.elapsedRealtimeNanos();
            long ts = Math.max(lastTimestampMs + 1, capture.epochMs);
            lastTimestampMs = ts;
            PoseLandmarker used = active;
            PoseLandmarkerResult result = used.detectForVideo(mp, ts);
            long t2 = SystemClock.elapsedRealtimeNanos();
            double inferMs = (t2 - t1) / 1e6;
            long nowMs = SystemClock.elapsedRealtime();
            inference.add(inferMs, nowMs);
            prep.add((t1 - t0) / 1e6, nowMs);
            readyAge.add(capture.ageMs + (t2 - t0) / 1e6, nowMs);
            frameWidth = bitmap.getWidth();
            frameHeight = bitmap.getHeight();
            if (nowMs - healthMs >= HEALTH_EVERY_MS) {
                healthMs = nowMs;
                lookAtHealth(bitmap, result.landmarks().size());
            }
            PoseFrame frame = withAppearances(
                    withBats(toFrame(result, capture.epochMs, inferMs, bitmap), bitmap),
                    bitmap,
                    nowMs);
            listener.onPose(frame);
            listener.onPicture(bitmap, frame, mirror);
            int want = photoWanted;
            if (want != 0) {
                photoWanted = 0;
                listener.onPhoto(PoseJson.photo(want, jpeg(bitmap, 960, 85)));
            }
            if (view && nowMs - viewMs >= viewEveryMs && painting.compareAndSet(false, true)) {
                viewMs = nowMs;
                int side = viewSide;
                painter.execute(() -> {
                    try {
                        String small = jpeg(bitmap, side, 60);
                        if (small != null && view) listener.onPhoto(PoseJson.view(small, mirror));
                    } finally {
                        painting.set(false);
                    }
                });
            }
            benchmark(inferMs, result.landmarks().size());
        } catch (Throwable e) {
            Log.w(TAG, "frame failed", e);
        } finally {
            image.close();
        }
    }

    /** Privacy-safe torso colour signature per body (0 skipped, 1 throttled, 2+ every frame). */
    private PoseFrame withAppearances(PoseFrame f, Bitmap picture, long nowMs) {
        if (f.bodies.length == 0) return f;
        if (f.bodies.length < 2 && nowMs - appearanceMs < APPEARANCE_SOLO_MS) return f;
        appearanceMs = nowMs;
        try {
            TorsoAppearance.PixelReader reader = new TorsoAppearance.PixelReader() {
                @Override
                public int width() {
                    return picture.getWidth();
                }

                @Override
                public int height() {
                    return picture.getHeight();
                }

                @Override
                public int pixelAt(int x, int y) {
                    return picture.getPixel(x, y);
                }
            };
            float[][] aps = new float[f.bodies.length][];
            boolean any = false;
            for (int i = 0; i < f.bodies.length; i++) {
                float[] ap = TorsoAppearance.extract(reader, f.bodies[i]);
                if (ap != null) {
                    aps[i] = ap;
                    any = true;
                }
            }
            if (!any) return f;
            return new PoseFrame(f.seq, f.captureEpochMs, f.inferenceMs, f.width, f.height,
                    f.bodies, f.world, f.bats, aps);
        } catch (RuntimeException e) {
            Log.w(TAG, "appearance sampling failed", e);
            return f;
        }
    }

    /** What the players hold, when a game asks for it. */
    private PoseFrame withBats(PoseFrame f, Bitmap picture) {
        if (!bat) {
            batWas = false;
            return f;
        }
        try {
            if (newView.getAndSet(false) || !batWas) finder.reset();
            batWas = true;
            long t0 = SystemClock.elapsedRealtimeNanos();
            finder.look(new BatFinder.Picture() {
                @Override
                public int width() {
                    return picture.getWidth();
                }

                @Override
                public int height() {
                    return picture.getHeight();
                }

                @Override
                public void read(int[] out) {
                    int w = picture.getWidth();
                    picture.getPixels(out, 0, w, 0, 0, w, picture.getHeight());
                }
            }, f.bodies);
            float[][] bats = new float[f.bodies.length][];
            for (int i = 0; i < bats.length; i++) bats[i] = finder.find(f.bodies[i], f.captureEpochMs);
            batSearch.add((SystemClock.elapsedRealtimeNanos() - t0) / 1e6,
                    SystemClock.elapsedRealtime());
            return new PoseFrame(f.seq, f.captureEpochMs, f.inferenceMs, f.width, f.height,
                    f.bodies, f.world, bats);
        } catch (RuntimeException e) {
            Log.w(TAG, "bat search failed", e);
            return f;
        }
    }

    /**
     * Twice a second: how bright the picture is and how hot the device. Short pictures can be too
     * dark to see anybody: after a few seconds of that the camera gets its own choice back.
     */
    private void lookAtHealth(Bitmap picture, int players) {
        double mean = brightness(picture);
        health.brightness(mean);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            PowerManager power = context.getSystemService(PowerManager.class);
            if (power != null) health.thermal(power.getCurrentThermalStatus());
        }
        darkLooks = players == 0 && mean < 26 ? darkLooks + 1 : 0;
        if (darkLooks == 8) new Handler(Looper.getMainLooper()).post(this::ownRate);
    }

    /** Mean brightness, 0 to 255, from a few pixels of a few rows. */
    private double brightness(Bitmap picture) {
        int w = picture.getWidth();
        int h = picture.getHeight();
        int n = Math.min(row.length, w);
        long sum = 0;
        int count = 0;
        for (int r = 1; r < 12; r++) {
            for (int part = 0; part < 3; part++) {
                int x = (w - n) * part / 2;
                picture.getPixels(row, 0, n, x, h * r / 12, n, 1);
                for (int i = 0; i < n; i += 4) {
                    int c = row[i];
                    sum += (((c >> 16) & 255) * 3 + ((c >> 8) & 255) * 6 + (c & 255)) / 10;
                    count++;
                }
            }
        }
        return count == 0 ? 0 : (double) sum / count;
    }

    /** Any thread. The next tracked frame goes to the page as a JPEG (it stays on the device). */
    void requestPhoto(int id) {
        photoWanted = id;
    }

    /** Any thread. Small pictures go to the page while it shows them (they stay on the device). */
    void showView(boolean on) {
        showView(on, 0, 0);
    }

    /** The same, larger or more often, for a game that shows the player; 0 keeps the usual. */
    void showView(boolean on, int side, int everyMs) {
        viewSide = side <= 0 ? VIEW_SIDE : Math.max(VIEW_SIDE, Math.min(640, side));
        viewEveryMs = everyMs <= 0 ? VIEW_EVERY_MS : Math.max(33, everyMs);
        view = on;
    }

    boolean isRunning() {
        return running;
    }

    /** The frame as a JPEG data URL, at most `side` pixels on the long side; null if it fails. */
    private static String jpeg(Bitmap b, int side, int quality) {
        try {
            int longSide = Math.max(b.getWidth(), b.getHeight());
            Bitmap small = b;
            if (longSide > side) {
                float k = (float) side / longSide;
                small = Bitmap.createScaledBitmap(b, Math.round(b.getWidth() * k),
                        Math.round(b.getHeight() * k), true);
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream(side * 100);
            small.compress(Bitmap.CompressFormat.JPEG, quality, out);
            return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (Throwable e) {
            return null;
        }
    }

    private static Bitmap upright(Bitmap src, int rotation) {
        if (rotation == 0) return src;
        Matrix m = new Matrix();
        m.postRotate(rotation);
        return Bitmap.createBitmap(src, 0, 0, src.getWidth(), src.getHeight(), m, false);
    }

    private PoseFrame toFrame(PoseLandmarkerResult r, long capEpochMs, double ms, Bitmap b) {
        List<List<NormalizedLandmark>> poses = r.landmarks();
        List<List<Landmark>> world = r.worldLandmarks();
        int n = 0;
        for (List<NormalizedLandmark> p : poses) if (p.size() == PoseJson.POINTS) n++;
        float[][] flat = new float[n][];
        float[][] flatWorld = world.size() == poses.size() ? new float[n][] : null;
        int k = 0;
        for (int i = 0; i < poses.size(); i++) {
            List<NormalizedLandmark> p = poses.get(i);
            if (p.size() != PoseJson.POINTS) continue;
            float[] f = new float[PoseJson.POINTS * 4];
            for (int j = 0; j < PoseJson.POINTS; j++) {
                NormalizedLandmark l = p.get(j);
                f[j * 4] = l.x();
                f[j * 4 + 1] = l.y();
                f[j * 4 + 2] = l.z();
                f[j * 4 + 3] = orZero(l.visibility());
            }
            flat[k] = f;
            if (flatWorld != null) {
                List<Landmark> w = world.get(i);
                if (w.size() != PoseJson.POINTS) {
                    flatWorld = null;
                } else {
                    float[] g = new float[PoseJson.POINTS * 4];
                    for (int j = 0; j < PoseJson.POINTS; j++) {
                        Landmark l = w.get(j);
                        g[j * 4] = l.x();
                        g[j * 4 + 1] = l.y();
                        g[j * 4 + 2] = l.z();
                        g[j * 4 + 3] = orZero(l.visibility());
                    }
                    flatWorld[k] = g;
                }
            }
            k++;
        }
        bodies = n;
        return new PoseFrame(seq++, capEpochMs, ms, b.getWidth(), b.getHeight(), flat, flatWorld);
    }

    private static float orZero(Optional<Float> v) {
        return v != null && v.isPresent() ? v.get() : 0f;
    }

    /** GPU, then CPU, on frames with a body; then keep the faster one. */
    private void benchmark(double ms, int bodiesSeen) {
        if (phase == Phase.DONE || bodiesSeen == 0) return;
        if (SystemClock.elapsedRealtime() < busyUntilMs) return;
        phaseFrames++;
        switch (phase) {
            case GPU_WARM:
                if (phaseFrames >= WARM_UP) next(Phase.GPU_MEASURE);
                break;
            case GPU_MEASURE:
                gpuTimes.add(ms, 0);
                if (phaseFrames >= MEASURE) {
                    gpuMedianMs = gpuTimes.percentile(0.5);
                    try {
                        cpu = createLandmarker(Delegate.CPU);
                        active = cpu;
                        delegate = "cpu";
                        lastTimestampMs = -1;
                        next(Phase.CPU_WARM);
                    } catch (Throwable e) {
                        Log.w(TAG, "CPU model failed", e);
                        delegateNote = "CPU failed";
                        next(Phase.DONE);
                    }
                }
                break;
            case CPU_WARM:
                if (phaseFrames >= WARM_UP / 2) next(Phase.CPU_MEASURE);
                break;
            case CPU_MEASURE:
                cpuTimes.add(ms, 0);
                if (phaseFrames >= MEASURE || DelegateChoice.clearlySlower(
                        gpuMedianMs, cpuTimes.percentile(0.5), phaseFrames)) {
                    cpuMedianMs = cpuTimes.percentile(0.5);
                    if (DelegateChoice.preferCpu(gpuMedianMs, cpuMedianMs)) {
                        closeModel(gpu);
                        gpu = null;
                        active = cpu;
                        delegate = "cpu";
                    } else {
                        closeModel(cpu);
                        cpu = null;
                        active = gpu;
                        delegate = "gpu";
                        lastTimestampMs = -1;
                    }
                    delegateNote = "faster";
                    remember();
                    next(Phase.DONE);
                    listener.onStatus(PoseJson.status("running", null, null, delegate));
                }
                break;
            default:
                break;
        }
    }

    private void next(Phase p) {
        phase = p;
        phaseFrames = 0;
    }
}
