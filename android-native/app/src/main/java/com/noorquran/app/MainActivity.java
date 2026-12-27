package com.noorquran.app;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.net.Uri;
import android.app.AlarmManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;

public class MainActivity extends Activity {
    private WebView webView;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        requestRuntimePermissions();
        webView = new WebView(this);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient());
        webView.addJavascriptInterface(new NoorBridge(), "NoorAndroid");
        setContentView(webView);
        webView.loadUrl("https://saadjoji.github.io/qrapp/");
    }

    private void requestRuntimePermissions() {
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 100);
        }
    }

    public class NoorBridge {
        @JavascriptInterface public void schedulePrayerAlarms(String json) {
            runOnUiThread(() -> {
                try {
                    JSONArray items = new JSONArray(json);
                    AdhanScheduler.schedule(MainActivity.this, items);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "تعذر إعداد مواقيت الأذان", Toast.LENGTH_SHORT).show();
                }
            });
        }
        @JavascriptInterface public void requestExactAlarmPermission() {
            if (Build.VERSION.SDK_INT >= 31) {
                AlarmManager alarms = (AlarmManager) getSystemService(ALARM_SERVICE);
                if (alarms != null && !alarms.canScheduleExactAlarms()) {
                    try {
                        Intent intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse(\"package:\" + getPackageName()));
                        startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    } catch (Exception ignored) { }
                }
            }
        }
        @JavascriptInterface public void setAdhanAudio(String voiceId, String audioUrl) {
            getSharedPreferences("noor_adhan", MODE_PRIVATE).edit()
                .putString("voice_id", voiceId).putString("audio_url", audioUrl).apply();
        }
        @JavascriptInterface public void stopAdhan() {
            stopService(new android.content.Intent(MainActivity.this, AdhanPlaybackService.class));
        }
    }

    @Override protected void onResume() {\n        super.onResume();\n        if (webView != null) webView.evaluateJavascript(\"window.dispatchEvent(new Event('noor-android-resumed'));\", null);\n    }\n\n    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
