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
import android.view.Window;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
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
            getWindow().setStatusBarColor(Color.rgb(239, 246, 255));
            getWindow().setNavigationBarColor(Color.rgb(239, 246, 255));
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        }
        String prayer = getIntent().getStringExtra("prayer_name");
        if (prayer == null || prayer.trim().isEmpty()) prayer = "الصلاة";
        setContentView(buildScreen(prayer));
    }

    private View buildScreen(String prayer) {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(dp(24), dp(32), dp(24), dp(28));
        GradientDrawable background = new GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            new int[]{Color.rgb(239, 247, 255), Color.rgb(247, 244, 255), Color.rgb(232, 246, 244)});
        root.setBackground(background);

        TextView eyebrow = text("نُورُ القُرآن", 15, 0xFF6E83A8, Typeface.BOLD);
        eyebrow.setGravity(Gravity.CENTER);
        root.addView(eyebrow, matchWrap());

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER);
        card.setPadding(dp(24), dp(34), dp(24), dp(30));
        GradientDrawable glass = new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            new int[]{0xEFFFFFFF, 0xDDFBFDFF});
        glass.setCornerRadius(dp(30));
        glass.setStroke(dp(1), 0xAFFFFFFF);
        card.setBackground(glass);
        if (Build.VERSION.SDK_INT >= 21) {
            card.setElevation(dp(12));
        }

        TextView icon = text("۞", 54, 0xFF8AA6D8, Typeface.NORMAL);
        icon.setGravity(Gravity.CENTER);
        card.addView(icon, matchWrap());

        TextView heading = text("حان الآن وقت صلاة", 19, 0xFF627493, Typeface.NORMAL);
        heading.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams headingParams = matchWrap();
        headingParams.topMargin = dp(18);
        card.addView(heading, headingParams);

        TextView prayerTitle = text(prayer, 38, 0xFF314B72, Typeface.BOLD);
        prayerTitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams prayerParams = matchWrap();
        prayerParams.topMargin = dp(8);
        card.addView(prayerTitle, prayerParams);

        TextView message = text("حَيَّ عَلَى الصَّلَاةِ\\nحَيَّ عَلَى الْفَلَاحِ", 21, 0xFF627A9B, Typeface.NORMAL);
        message.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams messageParams = matchWrap();
        messageParams.topMargin = dp(26);
        card.addView(message, messageParams);

        TextView hint = text("اسحب الشاشة إلى الأسفل للإغلاق", 13, 0xFF8B9BB4, Typeface.NORMAL);
        hint.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams hintParams = matchWrap();
        hintParams.topMargin = dp(24);
        card.addView(hint, hintParams);

        LinearLayout.LayoutParams cardParams = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        cardParams.topMargin = dp(34);
        cardParams.bottomMargin = dp(26);
        root.addView(card, cardParams);

        Button close = new Button(this);
        close.setText("إغلاق");
        close.setTextColor(0xFF526B91);
        close.setTextSize(15);
        close.setAllCaps(false);
        GradientDrawable closeBg = new GradientDrawable();
        closeBg.setColor(0xDFFFFFFF);
        closeBg.setCornerRadius(dp(24));
        closeBg.setStroke(dp(1), 0x99C8D7EC);
        close.setBackground(closeBg);
        close.setOnClickListener(v -> finish());
        LinearLayout.LayoutParams closeParams = new LinearLayout.LayoutParams(dp(156), dp(50));
        root.addView(close, closeParams);

        root.setOnTouchListener((v, event) -> {
            switch (event.getAction()) {
                case MotionEvent.ACTION_DOWN:
                    downY = event.getY();
                    downX = event.getX();
                    return true;
                case MotionEvent.ACTION_UP:
                    float dy = event.getY() - downY;
                    float dx = Math.abs(event.getX() - downX);
                    if (Math.abs(dy) > dp(72) && Math.abs(dy) > dx * 1.15f) finish();
                    return true;
            }
            return true;
        });
        return root;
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
