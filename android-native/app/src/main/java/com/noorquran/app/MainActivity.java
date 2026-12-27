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
import org.json.JSONObject;

public class MainActivity extends Activity {
    private WebView webView;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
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

    public class NoorBridge {
        private android.content.SharedPreferences nativeStore() {
            return getSharedPreferences("noor_web_storage", MODE_PRIVATE);
        }
        @JavascriptInterface public String getStorageItem(String key) { return nativeStore().getString("item:" + key, null); }
        @JavascriptInterface public void setStorageItem(String key, String value) { nativeStore().edit().putString("item:" + key, value).apply(); }
        @JavascriptInterface public void removeStorageItem(String key) { nativeStore().edit().remove("item:" + key).apply(); }
        @JavascriptInterface public String getStorageDump() {
            JSONObject data = new JSONObject();
            try { for (java.util.Map.Entry<String, ?> e : nativeStore().getAll().entrySet()) if (e.getKey().startsWith("item:")) data.put(e.getKey().substring(5), String.valueOf(e.getValue())); } catch (Exception ignored) { }
            return data.toString();
        }
        @JavascriptInterface public boolean hasNotificationPermission() {
            return Build.VERSION.SDK_INT < 33 ||
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        }
        @JavascriptInterface public void requestNotificationPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT < 33 ||
                    checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
                    dispatchNotificationPermissionResult(true);
                } else {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 101);
                }
            });
        }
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
                        Intent intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName()));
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

    private void dispatchNotificationPermissionResult(boolean granted) {
        if (webView != null) {
            webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('noor-android-notification-permission', {detail:{granted:" + granted + "}}));", null);
        }
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 101) {
            boolean granted = Build.VERSION.SDK_INT < 33 ||
                (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED);
            dispatchNotificationPermissionResult(granted);
        }
    }

    @Override protected void onResume() {
        super.onResume();
        if (webView != null) webView.evaluateJavascript("window.dispatchEvent(new Event('noor-android-resumed'));", null);
    }

    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
