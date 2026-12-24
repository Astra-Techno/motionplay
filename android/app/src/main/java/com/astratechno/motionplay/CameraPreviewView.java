package com.astratechno.motionplay;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;

/**
 * The phone's live camera picture with the tracked body drawn on it, whole and never cropped,
 * so players can see whether they fit in the picture. It shows the very pictures the tracker
 * worked on: no second camera stream, no copy, and the newest one wins, so a slow screen
 * never holds up the tracking. The pictures stay in this view.
 */
final class CameraPreviewView extends View {
    /** Pairs of MediaPipe pose points: shoulders, arms, trunk, legs, feet. */
    private static final int[] BONES = {
        11, 12, 11, 13, 13, 15, 12, 14, 14, 16, 11, 23, 12, 24, 23, 24,
        23, 25, 25, 27, 24, 26, 26, 28, 27, 31, 28, 32,
    };
    private static final int NOSE = 0;
    private static final float MIN_VISIBILITY = 0.5f;

    private static final class Shot {
        final Bitmap picture;
        final float[][] bodies;
        final boolean mirror;

        Shot(Bitmap picture, float[][] bodies, boolean mirror) {
            this.picture = picture;
            this.bodies = bodies;
            this.mirror = mirror;
        }
    }

    private volatile Shot shot;
    private int frameColor;
    private String emptyText = "";
    private final Paint picturePaint = new Paint(Paint.FILTER_BITMAP_FLAG);
    private final Paint bone = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint boneEdge = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint frame = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint back = new Paint();
    private final Paint words = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Matrix place = new Matrix();
    private final RectF box = new RectF();
    private final float dp;

    CameraPreviewView(Context context) {
        super(context);
        dp = getResources().getDisplayMetrics().density;
        bone.setColor(0xFF4DFF88);
        bone.setStrokeWidth(4 * dp);
        bone.setStrokeCap(Paint.Cap.ROUND);
        boneEdge.setColor(0xB0000000);
        boneEdge.setStrokeWidth(7 * dp);
        boneEdge.setStrokeCap(Paint.Cap.ROUND);
        frame.setStyle(Paint.Style.STROKE);
        frame.setStrokeWidth(6 * dp);
        back.setColor(0xFF05070F);
        words.setColor(0xFFFFFFFF);
        words.setTextAlign(Paint.Align.CENTER);
        words.setTextSize(18 * getResources().getDisplayMetrics().scaledDensity);
    }

    /** Any thread. The picture must not change afterwards. */
    void show(Bitmap picture, float[][] bodies, boolean mirror) {
        shot = new Shot(picture, bodies, mirror);
        postInvalidateOnAnimation();
    }

    /** Main thread. No picture: only the words on a dark box. */
    void clear() {
        shot = null;
        invalidate();
    }

    /** Main thread. The colour around the picture, and the words while there is none. */
    void setLook(int color, String whenEmpty) {
        if (color == frameColor && whenEmpty.equals(emptyText)) return;
        frameColor = color;
        emptyText = whenEmpty;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        Shot s = shot;
        float edge = frame.getStrokeWidth();
        float w = getWidth() - 2 * edge;
        float h = getHeight() - 2 * edge;
        if (w <= 0 || h <= 0) return;
        boolean empty = s == null || s.picture.isRecycled();
        float pw = empty ? 4 : s.picture.getWidth();
        float ph = empty ? 3 : s.picture.getHeight();
        float k = Math.min(w / pw, h / ph);
        float left = (getWidth() - pw * k) / 2;
        float top = (getHeight() - ph * k) / 2;
        box.set(left, top, left + pw * k, top + ph * k);
        if (empty) {
            canvas.drawRect(box, back);
            canvas.drawText(emptyText, box.centerX(), box.centerY(), words);
        } else {
            place.setScale(s.mirror ? -k : k, k);
            place.postTranslate(s.mirror ? box.right : left, top);
            canvas.drawBitmap(s.picture, place, picturePaint);
            canvas.save();
            canvas.clipRect(box);
            for (float[] b : s.bodies) {
                drawBody(canvas, b, s.mirror, boneEdge);
                drawBody(canvas, b, s.mirror, bone);
            }
            canvas.restore();
        }
        box.inset(-edge / 2, -edge / 2);
        frame.setColor(frameColor);
        canvas.drawRoundRect(box, edge, edge, frame);
    }

    private void drawBody(Canvas canvas, float[] b, boolean mirror, Paint paint) {
        for (int i = 0; i < BONES.length; i += 2) {
            int p = BONES[i];
            int q = BONES[i + 1];
            if (b[p * 4 + 3] < MIN_VISIBILITY || b[q * 4 + 3] < MIN_VISIBILITY) continue;
            canvas.drawLine(x(b, p, mirror), y(b, p), x(b, q, mirror), y(b, q), paint);
        }
        if (b[NOSE * 4 + 3] >= MIN_VISIBILITY) {
            canvas.drawCircle(x(b, NOSE, mirror), y(b, NOSE), paint.getStrokeWidth() * 1.3f, paint);
        }
    }

    private float x(float[] b, int point, boolean mirror) {
        float v = b[point * 4];
        return box.left + (mirror ? 1 - v : v) * box.width();
    }

    private float y(float[] b, int point) {
        return box.top + b[point * 4 + 1] * box.height();
    }
}
