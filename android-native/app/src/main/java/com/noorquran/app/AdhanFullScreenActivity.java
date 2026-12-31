package com.noorquran.app;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

public class AdhanFullScreenActivity extends Activity {
    private float downY;
    private float downX;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
            | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
        if (Build.VERSION.SDK_INT >= 21) {
            getWindow().setStatusBarColor(Color.rgb(239, 247, 255));
            getWindow().setNavigationBarColor(Color.rgb(239, 247, 255));
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
        String prayer = getIntent().getStringExtra("prayer_name");
        if (prayer == null || prayer.trim().isEmpty()) prayer = "الصلاة";
        setContentView(buildScreen(prayer));
    }

    private View buildScreen(String prayer) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(0xFFF0F6FC);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(dp(22), dp(34), dp(22), dp(30));
        GradientDrawable background = new GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            new int[]{0xFFF0F7FF, 0xFFF8F7FF, 0xFFEAF7F3});
        root.setBackground(background);

        TextView brand = text("نُورُ القُرآن", 19, 0xFF6885A6, Typeface.BOLD);
        brand.setGravity(Gravity.CENTER);
        root.addView(brand, matchWrap());

        TextView subtitle = text("تذكير لطيف بموعد الصلاة", 13, 0xFF91A3B8, Typeface.NORMAL);
        subtitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subtitleParams = matchWrap();
        subtitleParams.topMargin = dp(5);
        root.addView(subtitle, subtitleParams);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER);
        card.setPadding(dp(22), dp(30), dp(22), dp(30));
        GradientDrawable glass = new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            new int[]{0xEFFFFFFF, 0xDDFBFDFF, 0xD9F1F8F5});
        glass.setCornerRadius(dp(30));
        glass.setStroke(dp(1), 0xE6FFFFFF);
        card.setBackground(glass);
        if (Build.VERSION.SDK_INT >= 21) card.setElevation(dp(15));

        // Fine inner glass outline.
        LinearLayout inner = new LinearLayout(this);
        inner.setOrientation(LinearLayout.VERTICAL);
        inner.setGravity(Gravity.CENTER);
        inner.setPadding(dp(14), dp(18), dp(14), dp(18));
        GradientDrawable innerGlass = new GradientDrawable();
        innerGlass.setColor(0x22FFFFFF);
        innerGlass.setCornerRadius(dp(23));
        innerGlass.setStroke(dp(1), 0x66FFFFFF);
        inner.setBackground(innerGlass);
        card.addView(inner, matchWrap());

        TextView emblem = text("۞", 34, 0xFF82A995, Typeface.NORMAL);
        emblem.setGravity(Gravity.CENTER);
        GradientDrawable emblemBg = new GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            new int[]{0xEFFFFFFF, 0xDDE8F5EE});
        emblemBg.setShape(GradientDrawable.OVAL);
        emblemBg.setStroke(dp(1), 0xCCFFFFFF);
        emblem.setBackground(emblemBg);
        LinearLayout.LayoutParams emblemParams = new LinearLayout.LayoutParams(dp(66), dp(66));
        emblemParams.gravity = Gravity.CENTER;
        emblemParams.bottomMargin = dp(18);
        inner.addView(emblem, emblemParams);

        TextView heading = text("حَانَ الآنَ وَقْتُ صَلَاةِ", 20, 0xFF7186A0, Typeface.NORMAL);
        heading.setGravity(Gravity.CENTER);
        heading.setTextDirection(View.TEXT_DIRECTION_RTL);
        inner.addView(heading, matchWrap());

        TextView prayerTitle = text(prayer, 48, 0xFF345477, Typeface.BOLD);
        prayerTitle.setGravity(Gravity.CENTER);
        prayerTitle.setTextDirection(View.TEXT_DIRECTION_RTL);
        LinearLayout.LayoutParams prayerParams = matchWrap();
        prayerParams.topMargin = dp(12);
        inner.addView(prayerTitle, prayerParams);

        View divider = new View(this);
        GradientDrawable line = new GradientDrawable();
        line.setColor(0x80AFC7D9);
        line.setCornerRadius(dp(2));
        divider.setBackground(line);
        LinearLayout.LayoutParams dividerParams = new LinearLayout.LayoutParams(dp(66), dp(2));
        dividerParams.gravity = Gravity.CENTER;
        dividerParams.topMargin = dp(22);
        dividerParams.bottomMargin = dp(20);
        inner.addView(divider, dividerParams);

        TextView message = text("حَيَّ عَلَى الصَّلَاةِ\nحَيَّ عَلَى الْفَلَاحِ", 23, 0xFF567491, Typeface.BOLD);
        message.setGravity(Gravity.CENTER);
        message.setLineSpacing(dp(9), 1.0f);
        message.setTextDirection(View.TEXT_DIRECTION_RTL);
        inner.addView(message, matchWrap());

        LinearLayout.LayoutParams cardParams = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        cardParams.topMargin = dp(34);
        cardParams.bottomMargin = dp(24);
        root.addView(card, cardParams);

        TextView hint = text("اسحب إلى الأسفل لإغلاق النافذة", 14, 0xFF8297AD, Typeface.NORMAL);
        hint.setGravity(Gravity.CENTER);
        root.addView(hint, matchWrap());

        Button close = new Button(this);
        close.setText("إغلاق");
        close.setTextColor(0xFF4F7190);
        close.setTextSize(16);
        close.setAllCaps(false);
        GradientDrawable closeBg = new GradientDrawable(
            GradientDrawable.Orientation.LEFT_RIGHT,
            new int[]{0xF4FFFFFF, 0xEAF1F8F5});
        closeBg.setCornerRadius(dp(26));
        closeBg.setStroke(dp(1), 0xC6FFFFFF);
        close.setBackground(closeBg);
        close.setOnClickListener(v -> finish());
        LinearLayout.LayoutParams closeParams = new LinearLayout.LayoutParams(dp(180), dp(52));
        closeParams.gravity = Gravity.CENTER;
        closeParams.topMargin = dp(18);
        root.addView(close, closeParams);

        root.setOnTouchListener((v, event) -> handleSwipe(event));
        card.setOnTouchListener((v, event) -> handleSwipe(event));
        inner.setOnTouchListener((v, event) -> handleSwipe(event));
        scroll.setVerticalScrollBarEnabled(false);
        scroll.setOnTouchListener((v, event) -> handleSwipe(event));
        scroll.addView(root);
        return scroll;
    }

    private boolean handleSwipe(MotionEvent event) {
        switch (event.getAction()) {
            case MotionEvent.ACTION_DOWN:
                downY = event.getY();
                downX = event.getX();
                return true;
            case MotionEvent.ACTION_UP:
                float dy = event.getY() - downY;
                float dx = Math.abs(event.getX() - downX);
                if (dy > dp(76) && dy > dx * 1.15f) finish();
                return true;
        }
        return true;
    }

    private TextView text(String value, int size, int color, int style) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        view.setTypeface(Typeface.create("sans-serif", style));
        return view;
    }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
    }

    private int dp(float value) {
        return (int) (value * getResources().getDisplayMetrics().density + 0.5f);
    }
}
