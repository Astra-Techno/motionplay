package com.astratechno.motionplay;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.List;

/**
 * The phone's "Camera for a TV" screen: the live camera picture on one side, and on the other
 * a big coloured sign that says whether the camera works, readable from where the players
 * stand, then the TV link and the buttons. Only shows things; MainActivity decides.
 */
final class CameraPanel extends FrameLayout {
    interface Actions {
        void switchCamera();
        /** Allow the camera, or open it again. */
        void retryCamera();
        void leave();
        void connectTyped(String address);
        void useTv(TvCameraSender.Tv tv);
    }

    static final String TIP = "Stand this phone sideways near the TV, 2 to 3 metres from the "
            + "players. The video stays on this phone; only the moves go to the TV.";

    private static final int INK = 0xFF10152B;
    private static final int YELLOW = 0xFFFFCF3F;

    final CameraPreviewView preview;
    private final LinearLayout halves;
    private final LinearLayout column;
    private final LinearLayout sign;
    private final GradientDrawable signBack = new GradientDrawable();
    private final TextView signTitle;
    private final TextView signLine;
    private final TextView signHelp;
    private final TextView link;
    private final TextView detail;
    private final TextView tip;
    private final LinearLayout tvs;
    private final LinearLayout find;
    private final EditText address;
    private final TextView switchButton;
    private final TextView retryButton;
    private Boolean upright;

    CameraPanel(Context context, Actions actions) {
        super(context);
        setBackgroundColor(INK);
        setClickable(true); // touches never reach the game page below

        halves = new LinearLayout(context);
        addView(halves, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
        preview = new CameraPreviewView(context);
        halves.addView(preview);
        column = new LinearLayout(context);
        column.setOrientation(LinearLayout.VERTICAL);
        halves.addView(column);

        sign = new LinearLayout(context);
        sign.setOrientation(LinearLayout.VERTICAL);
        sign.setPadding(dp(12), dp(6), dp(12), dp(8));
        signBack.setCornerRadius(dp(12));
        sign.setBackground(signBack);
        signTitle = oneLine(64);
        signTitle.setTypeface(Typeface.create("sans-serif-black", Typeface.NORMAL));
        sign.addView(signTitle, wide(dp(62)));
        signLine = oneLine(40);
        sign.addView(signLine, wide(dp(44)));
        signHelp = text("", 16, true);
        sign.addView(signHelp);
        column.addView(sign, wide(LinearLayout.LayoutParams.WRAP_CONTENT));

        // Everything fits a phone on its side; it only scrolls with very large system text.
        ScrollView scroll = new ScrollView(context);
        scroll.setFillViewport(true);
        LinearLayout middle = new LinearLayout(context);
        middle.setOrientation(LinearLayout.VERTICAL);
        middle.setGravity(Gravity.CENTER);
        scroll.addView(middle);
        column.addView(scroll, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));

        link = text("", 18, true);
        link.setTextColor(YELLOW);
        middle.addView(link);
        detail = text("", 14, false);
        middle.addView(detail);
        tip = text(TIP, 13, false);
        tip.setTextColor(0xCCFFFFFF);
        middle.addView(tip);

        tvs = new LinearLayout(context);
        tvs.setOrientation(LinearLayout.VERTICAL);
        tvs.setGravity(Gravity.CENTER_HORIZONTAL);
        middle.addView(tvs);

        find = new LinearLayout(context);
        find.setGravity(Gravity.CENTER);
        address = new EditText(context);
        address.setHint("TV address, like 192.168.1.23");
        address.setHintTextColor(0x99FFFFFF);
        address.setTextColor(Color.WHITE);
        address.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        address.setSingleLine(true);
        address.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        address.setImeOptions(EditorInfo.IME_ACTION_GO);
        address.setOnEditorActionListener((v, action, e) -> {
            actions.connectTyped(address.getText().toString());
            return true;
        });
        find.addView(address, new LinearLayout.LayoutParams(0,
                LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        find.addView(button("Connect", v -> actions.connectTyped(address.getText().toString())));
        middle.addView(find, wide(LinearLayout.LayoutParams.WRAP_CONTENT));

        LinearLayout row = new LinearLayout(context);
        row.setGravity(Gravity.CENTER);
        switchButton = button("Switch camera", v -> actions.switchCamera());
        row.addView(switchButton);
        retryButton = button("Try again", v -> actions.retryCamera());
        row.addView(retryButton);
        row.addView(button("Stop", v -> actions.leave()));
        column.addView(row, wide(LinearLayout.LayoutParams.WRAP_CONTENT));

        showTvs(null, actions);
    }

    /** Keeps the picture and the words clear of the camera hole and the rounded corners. */
    void setSafeEdges(int left, int top, int right, int bottom) {
        int pad = dp(10);
        halves.setPadding(Math.max(pad, left), Math.max(pad, top),
                Math.max(pad, right), Math.max(pad, bottom));
    }

    @Override
    protected void onMeasure(int widthSpec, int heightSpec) {
        // Some large screens ignore the app's sideways lock.
        boolean tall = MeasureSpec.getSize(heightSpec) > MeasureSpec.getSize(widthSpec);
        if (upright == null || upright != tall) {
            upright = tall;
            halves.setOrientation(tall ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL);
            LinearLayout.LayoutParams p = share(tall, 1.2f);
            p.setMargins(0, 0, tall ? 0 : dp(12), tall ? dp(12) : 0);
            preview.setLayoutParams(p);
            column.setLayoutParams(share(tall, 1f));
        }
        super.onMeasure(widthSpec, heightSpec);
    }

    private static LinearLayout.LayoutParams share(boolean tall, float weight) {
        int full = LinearLayout.LayoutParams.MATCH_PARENT;
        return new LinearLayout.LayoutParams(tall ? full : 0, tall ? 0 : full, weight);
    }

    /** The sign and the colour around the picture. */
    void showCamera(CameraHealth.State state, int players, String message) {
        int color;
        int ink = Color.WHITE;
        String title = "CAMERA ON";
        String line = "";
        String help = "";
        String empty = "No camera picture";
        String retry = "Try again";
        switch (state) {
            case PLAYER:
                color = 0xFF137A33;
                line = CameraHealth.playersSeen(players);
                break;
            case NOBODY:
                color = YELLOW;
                ink = INK;
                line = "Nobody in view";
                break;
            case STARTING:
                color = 0xFF2F5BD0;
                title = "STARTING";
                line = "Please wait…";
                empty = "Starting the camera…";
                break;
            case DENIED:
                color = 0xFFC62828;
                title = "CAMERA OFF";
                help = BuildConfig.PRODUCT_NAME
                        + " is not allowed to use the camera. Tap Allow camera.";
                retry = "Allow camera";
                break;
            case NO_PICTURE:
                color = 0xFFC62828;
                title = "CAMERA OFF";
                help = "No picture is coming. Close other camera apps, then tap Try again.";
                break;
            default:
                color = 0xFFC62828;
                title = "CAMERA OFF";
                help = message;
        }
        boolean off = state == CameraHealth.State.DENIED || state == CameraHealth.State.FAILED
                || state == CameraHealth.State.NO_PICTURE;
        signBack.setColor(color);
        put(signTitle, title, ink);
        put(signLine, line, ink);
        put(signHelp, help, ink);
        // Brighter than the sign's green, to stand out on the dark screen.
        preview.setLook(state == CameraHealth.State.PLAYER ? 0xFF2EDB6E : color, empty);
        if (off) preview.clear(); // an old picture would look like a working camera
        put(retryButton, off ? retry : "", INK);
        setShown(switchButton, !off);
    }

    /** The TV link. detailText: camera, model and speed, only while connected. */
    void showLink(String text, String detailText, boolean choosing) {
        put(link, text, YELLOW);
        put(detail, detailText, Color.WHITE);
        setShown(tip, !choosing);
        setShown(find, choosing && tvs.getChildCount() < 2); // a list to pick from needs the room
        setShown(tvs, choosing);
    }

    void showTvs(List<TvCameraSender.Tv> list, Actions actions) {
        tvs.removeAllViews();
        if (list == null) return;
        for (TvCameraSender.Tv tv : list) {
            boolean twice = false;
            for (TvCameraSender.Tv other : list) twice |= other != tv && other.name.equals(tv.name);
            tvs.addView(button(SenderWords.button(tv.name, tv.host, twice,
                            !tv.paired && !(BuildConfig.LINK_V1 && tv.open)),
                    v -> actions.useTv(tv)));
        }
    }

    /** Sets words only when they changed (this runs twice a second); hides an empty line. */
    private static void put(TextView t, String s, int color) {
        if (!s.contentEquals(t.getText())) t.setText(s);
        if (t.getCurrentTextColor() != color) t.setTextColor(color);
        setShown(t, !s.isEmpty());
    }

    private static void setShown(View v, boolean shown) {
        int want = shown ? View.VISIBLE : View.GONE;
        if (v.getVisibility() != want) v.setVisibility(want);
    }

    private static LinearLayout.LayoutParams wide(int height) {
        return new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, height);
    }

    /** One bold line, as big as the width allows. Sized in dp: it already fills its box. */
    private TextView oneLine(int maxDp) {
        TextView t = text("", 20, true);
        t.setPadding(0, 0, 0, 0);
        t.setMaxLines(1);
        t.setIncludeFontPadding(false);
        t.setAutoSizeTextTypeUniformWithConfiguration(16, maxDp, 1, TypedValue.COMPLEX_UNIT_DIP);
        return t;
    }

    private TextView text(String s, int sp, boolean bold) {
        TextView t = new TextView(getContext());
        t.setText(s);
        t.setTextColor(Color.WHITE);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setPadding(0, dp(3), 0, dp(3));
        return t;
    }

    private TextView button(String label, View.OnClickListener click) {
        TextView b = text(label, 17, true);
        b.setTextColor(INK);
        b.setBackgroundColor(YELLOW);
        b.setPadding(dp(18), dp(12), dp(18), dp(12));
        b.setFocusable(true);
        b.setClickable(true);
        b.setOnClickListener(click);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(dp(6), dp(6), dp(6), dp(2));
        b.setLayoutParams(lp);
        return b;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
