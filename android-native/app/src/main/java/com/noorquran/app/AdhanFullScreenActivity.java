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
        scroll.setBackgroundColor(Color.rgb(239, 247, 255));

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(dp(22), dp(34), dp(22), dp(30));
        GradientDrawable background = new GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            new int[]{0xFFF0F7FF, 0xFFF8F6FF, 0xFFEAF7F4});
        root.setBackground(background);

        TextView brand = text("نُورُ القُرآن", 19, 0xFF6F86A9, Typeface.BOLD);
        brand.setGravity(Gravity.CENTER);
        root.addView(brand, matchWrap());

        TextView subtitle = text("مواقيت الصلاة", 14, 0xFF92A2BA, Typeface.NORMAL);
        subtitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subtitleParams = matchWrap();
        subtitleParams.topMargin = dp(5);
        root.addView(subtitle, subtitleParams);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER);
        card.setPadding(dp(24), dp(42), dp(24), dp(42));
        GradientDrawable glass = new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            new int[]{0xF2FFFFFF, 0xE8FFFFFF, 0xDDF8FCFF});
        glass.setCornerRadius(dp(34));
        glass.setStroke(dp(1), 0xCCFFFFFF);
        card.setBackground(glass);
        if (Build.VERSION.SDK_INT >= 21) card.setElevation(dp(18));

        TextView heading = text("حَانَ الآنَ وَقْتُ صَلَاةِ", 22, 0xFF7184A1, Typeface.NORMAL);
        heading.setGravity(Gravity.CENTER);
        heading.setTextDirection(View.TEXT_DIRECTION_RTL);
        card.addView(heading, matchWrap());

        TextView prayerTitle = text(prayer, 52, 0xFF304C73, Typeface.BOLD);
        prayerTitle.setGravity(Gravity.CENTER);
        prayerTitle.setTextDirection(View.TEXT_DIRECTION_RTL);
        LinearLayout.LayoutParams prayerParams = matchWrap();
        prayerParams.topMargin = dp(18);
        card.addView(prayerTitle, prayerParams);

        View divider = new View(this);
        GradientDrawable line = new GradientDrawable();
        line.setColor(0x80AFC4E0);
        line.setCornerRadius(dp(2));
        divider.setBackground(line);
        LinearLayout.LayoutParams dividerParams = new LinearLayout.LayoutParams(dp(76), dp(2));
        dividerParams.gravity = Gravity.CENTER;
        dividerParams.topMargin = dp(28);
        dividerParams.bottomMargin = dp(26);
        card.addView(divider, dividerParams);

        TextView message = text("حَيَّ عَلَى الصَّلَاةِ\nحَيَّ عَلَى الْفَلَاحِ", 25, 0xFF526F91, Typeface.BOLD);
        message.setGravity(Gravity.CENTER);
        message.setLineSpacing(dp(10), 1.0f);
        message.setTextDirection(View.TEXT_DIRECTION_RTL);
        card.addView(message, matchWrap());

        LinearLayout.LayoutParams cardParams = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        cardParams.topMargin = dp(38);
        cardParams.bottomMargin = dp(28);
        root.addView(card, cardParams);

        TextView hint = text("اسحب إلى الأسفل لإغلاق الشاشة", 15, 0xFF8295B1, Typeface.NORMAL);
        hint.setGravity(Gravity.CENTER);
        root.addView(hint, matchWrap());

        Button close = new Button(this);
        close.setText("إغلاق");
        close.setTextColor(0xFF526B91);
        close.setTextSize(17);
        close.setAllCaps(false);
        GradientDrawable closeBg = new GradientDrawable();
        closeBg.setColor(0xEFFFFFFF);
        closeBg.setCornerRadius(dp(28));
        closeBg.setStroke(dp(1), 0xB8C8D7EC);
        close.setBackground(closeBg);
        close.setOnClickListener(v -> finish());
        LinearLayout.LayoutParams closeParams = new LinearLayout.LayoutParams(dp(190), dp(56));
        closeParams.gravity = Gravity.CENTER;
        closeParams.topMargin = dp(20);
        root.addView(close, closeParams);

        root.setOnTouchListener((v, event) -> handleSwipe(event));
        card.setOnTouchListener((v, event) -> handleSwipe(event));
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
