package com.astratechno.motionplay;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Keeps a clip the player recorded and asked to save: the page sends it in parts, and it goes into
 * the device's own gallery (Movies/MotionPlay). A picture goes the same way to Pictures/MotionPlay,
 * a table or a copy of the studio's desk to Download/MotionPlay.
 * Nothing is sent anywhere. A clip that is not finished leaves nothing behind.
 */
final class ClipSaver {
    interface Sink {
        void send(String json);
    }

    private static final String TAG = "MotionPlay";
    static final long MOST_BYTES = 200L * 1024 * 1024;

    private final Context context;
    private final Sink sink;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    // Worker thread only.
    private int id;
    private int nextPart;
    private File file;
    private OutputStream out;
    private long bytes;

    ClipSaver(Context context, Sink sink) {
        this.context = context.getApplicationContext();
        this.sink = sink;
        worker.execute(this::sweep);
    }

    /** One part of a clip; parts come in order, and the last one says so. */
    void part(int clip, int part, String data, boolean last, String name, String mime) {
        if (worker.isShutdown()) return;
        worker.execute(() -> {
            try {
                take(clip, part, data, last, name, mime);
            } catch (IOException | RuntimeException e) {
                Log.w(TAG, "clip not saved", e);
                drop();
                sink.send(PoseJson.saved(clip, false, null));
            }
        });
    }

    void release() {
        worker.execute(this::drop);
        worker.shutdown();
    }

    private void take(int clip, int part, String data, boolean last, String name, String mime)
            throws IOException {
        if (part == 0) {
            drop();
            id = clip;
            nextPart = 0;
            bytes = 0;
            file = new File(folder(), "clip-" + clip + ".part");
            out = new FileOutputStream(file);
        }
        if (clip != id || part != nextPart || out == null) throw new IOException("part missing");
        nextPart++;
        byte[] b = Base64.decode(data, Base64.DEFAULT);
        bytes += b.length;
        if (bytes > MOST_BYTES) throw new IOException("too long");
        out.write(b);
        if (!last) return;
        out.close();
        out = null;
        String image = ClipName.image(mime);
        String document = ClipName.document(mime);
        String where = document != null
                ? keep(ClipName.safeDocument(name, document), document,
                        Environment.DIRECTORY_DOWNLOADS, ClipSaver::downloads)
                : image != null
                ? keep(ClipName.safeImage(name, image), image, Environment.DIRECTORY_PICTURES,
                        MediaStore.Images.Media::getContentUri)
                : keep(ClipName.safe(name), ClipName.video(mime), Environment.DIRECTORY_MOVIES,
                        MediaStore.Video.Media::getContentUri);
        drop();
        sink.send(PoseJson.saved(clip, true, where));
    }

    /** The gallery's own list for this kind of file, on a volume of the device. */
    private interface Shelf {
        Uri on(String volume);
    }

    /** Only asked on Android 10 and later; before, a file goes to the app's own folder. */
    private static Uri downloads(String volume) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                ? MediaStore.Downloads.getContentUri(volume)
                : Uri.EMPTY;
    }

    private String keep(String name, String mime, String folder, Shelf shelf) throws IOException {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            // Older Android: the app's own folder needs no permission to write.
            File own = context.getExternalFilesDir(folder);
            if (own == null) throw new IOException("no storage");
            File to = new File(own, name);
            try (InputStream in = new FileInputStream(file); OutputStream o = new FileOutputStream(to)) {
                copy(in, o);
            }
            return to.getName();
        }
        ContentResolver r = context.getContentResolver();
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, folder + "/MotionPlay");
        v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = r.insert(shelf.on(MediaStore.VOLUME_EXTERNAL_PRIMARY), v);
        if (uri == null) throw new IOException("the gallery refused");
        try (InputStream in = new FileInputStream(file); OutputStream o = r.openOutputStream(uri)) {
            if (o == null) throw new IOException("the gallery refused");
            copy(in, o);
        } catch (IOException e) {
            r.delete(uri, null, null);
            throw e;
        }
        v.clear();
        v.put(MediaStore.MediaColumns.IS_PENDING, 0);
        r.update(uri, v, null, null);
        return folder + "/MotionPlay";
    }

    private static void copy(InputStream in, OutputStream o) throws IOException {
        byte[] buf = new byte[64 * 1024];
        for (int n; (n = in.read(buf)) > 0; ) o.write(buf, 0, n);
    }

    private File folder() {
        File f = new File(context.getCacheDir(), "clips");
        if (!f.isDirectory() && !f.mkdirs()) Log.w(TAG, "no room for clips");
        return f;
    }

    /** What a stopped app left behind. */
    private void sweep() {
        File[] old = folder().listFiles();
        if (old != null) for (File f : old) if (!f.delete()) Log.w(TAG, "a clip part stays");
    }

    private void drop() {
        try {
            if (out != null) out.close();
        } catch (IOException ignored) {
            // it goes anyway
        }
        out = null;
        if (file != null && file.exists() && !file.delete()) Log.w(TAG, "a clip part stays");
        file = null;
    }
}
