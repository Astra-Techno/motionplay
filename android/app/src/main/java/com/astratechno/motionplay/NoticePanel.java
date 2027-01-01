package com.astratechno.motionplay;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.util.TypedValue;
import android.view.Gravity;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * A plain screen of the app itself, for when the games can't be shown: what is wrong and one or
 * two buttons, which the remote's arrows and OK reach. Never an empty or black screen.
 */
final class NoticePanel extends ScrollView {
    private final LinearLayout column;
    private final LinearLayout buttons;

    NoticePanel(Context context, String title, String text) {
        super(context);
        setBackgroundColor(0xFF10152B);
        setFillViewport(true);
        column = new LinearLayout(context);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setGravity(Gravity.CENTER);
        int pad = dp(32);
        column.setPadding(pad, pad, pad, pad);
        addView(column, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT));
        line(title, 28, true);
        line(text, 18, false);
        buttons = new LinearLayout(context);
        buttons.setGravity(Gravity.CENTER);
        column.addView(buttons);
    }

    /** The first button has the focus, so the remote's OK works at once. */
    NoticePanel button(String label, Runnable click) {
        TextView b = text(label, 18, true);
        b.setTextColor(0xFF10152B);
        b.setPadding(dp(22), dp(12), dp(22), dp(12));
        StateListDrawable back = new StateListDrawable();
        back.addState(new int[] {android.R.attr.state_focused}, box(Color.WHITE));
        back.addState(new int[0], box(0xFFFFCF3F));
        b.setBackground(back);
        b.setFocusable(true);
        b.setClickable(true);
        b.setOnClickListener(v -> click.run());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(dp(8), dp(18), dp(8), 0);
        buttons.addView(b, lp);
        if (buttons.getChildCount() == 1) b.post(b::requestFocus);
        return this;
    }

    private GradientDrawable box(int color) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(12));
        return d;
    }

    private void line(String s, int sp, boolean bold) {
        TextView t = text(s, sp, bold);
        t.setMaxWidth(dp(720));
        t.setPadding(0, 0, 0, dp(12));
        column.addView(t, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
    }

    private TextView text(String s, int sp, boolean bold) {
        TextView t = new TextView(getContext());
        t.setText(s);
        t.setTextColor(Color.WHITE);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
