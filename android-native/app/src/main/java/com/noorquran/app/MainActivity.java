package com.noorquran.app;

import android.Manifest;
import android.webkit.GeolocationPermissions;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.content.pm.PackageManager;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.net.Uri;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebSettings;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.ServiceWorkerController;
import android.webkit.ServiceWorkerClient;
import androidx.webkit.WebViewAssetLoader;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private WebView webView;
    private GeolocationPermissions.Callback pendingGeoCallback;
    private String pendingGeoOrigin;
    private WebViewAssetLoader assetLoader;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        assetLoader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();

        // Let the PWA service worker cache the bundled site and its previously downloaded data.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
                @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                    return assetLoader.shouldInterceptRequest(request.getUrl());
                }
            });
        }

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        webView.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                return assetLoader.shouldInterceptRequest(android.net.Uri.parse(url));
            }
            @Override public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                // The website shell is bundled in the APK; it opens even without a network connection.
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (hasLocationPermission()) {
                    callback.invoke(origin, true, false);
                } else {
                    pendingGeoOrigin = origin;
                    pendingGeoCallback = callback;
                    requestPermissions(new String[]{
                        Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION
                    }, 102);
                }
            }
        });
        webView.addJavascriptInterface(new NoorBridge(), "NoorAndroid");
        setContentView(webView);
        // Serve local APK assets from a secure HTTPS-like origin so geolocation and service workers work.
        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
    }

    public class NoorBridge {
        private android.content.SharedPreferences nativeStore() {
            return getSharedPreferences("noor_web_storage", MODE_PRIVATE);
        }
        @JavascriptInterface public boolean isLocationEnabled() {
            try {
                android.location.LocationManager manager = (android.location.LocationManager) getSystemService(LOCATION_SERVICE);
                return manager != null && manager.isLocationEnabled();
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void openLocationSettings() {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "تعذر فتح إعدادات الموقع", Toast.LENGTH_SHORT).show();
                }
            });
        }
        @JavascriptInterface public String getStorageItem(String key) { return nativeStore().getString("item:" + key, null); }
        @JavascriptInterface public void setStorageItem(String key, String value) { nativeStore().edit().putString("item:" + key, value).apply(); }
        @JavascriptInterface public void removeStorageItem(String key) { nativeStore().edit().remove("item:" + key).apply(); }
        @JavascriptInterface public String getStorageDump() {
            JSONObject data = new JSONObject();
            try { for (java.util.Map.Entry<String, ?> e : nativeStore().getAll().entrySet()) if (e.getKey().startsWith("item:")) data.put(e.getKey().substring(5), String.valueOf(e.getValue())); } catch (Exception ignored) { }
            return data.toString();
        }
        @JavascriptInterface public boolean isAdhanAudioCached(String voiceId) {
            java.io.File file = new java.io.File(getFilesDir(), "adhan-" + voiceId + ".mp3");
            return file.isFile() && file.length() > 0;
        }
        @JavascriptInterface public String getAdhanAudioDownloadStatus(String voiceId) {
            return getSharedPreferences("noor_adhan", MODE_PRIVATE)
                .getString("download_status:" + voiceId, "idle");
        }
        @JavascriptInterface public String getAdhanAudioDownloadError(String voiceId) {
            return getSharedPreferences("noor_adhan", MODE_PRIVATE)
                .getString("download_error:" + voiceId, "تعذر تحميل الملف");
        }
        @JavascriptInterface public void cacheAdhanAudio(String voiceId, String audioUrl) {
            android.content.SharedPreferences prefs = getSharedPreferences("noor_adhan", MODE_PRIVATE);
            if (isAdhanAudioCached(voiceId)) {
                prefs.edit().putString("download_status:" + voiceId, "success").apply();
                return;
            }
            long startedAt = prefs.getLong("download_started:" + voiceId, 0L);
            boolean alreadyDownloading = "downloading".equals(prefs.getString("download_status:" + voiceId, "idle"));
            // Recover downloads left in a stale "downloading" state after the app or process was stopped.
            if (alreadyDownloading && startedAt > 0L && System.currentTimeMillis() - startedAt < 180000L) return;
            prefs.edit().putString("download_status:" + voiceId, "downloading")
                .putLong("download_started:" + voiceId, System.currentTimeMillis())
                .remove("download_error:" + voiceId).apply();
            new Thread(() -> {
                java.net.HttpURLConnection connection = null;
                java.io.File temp = new java.io.File(getCacheDir(), "adhan-" + voiceId + ".tmp");
                java.io.File target = new java.io.File(getFilesDir(), "adhan-" + voiceId + ".mp3");
                try {
                    connection = (java.net.HttpURLConnection) new java.net.URL(audioUrl).openConnection();
                    connection.setInstanceFollowRedirects(true);
                    connection.setConnectTimeout(30000);
                    connection.setReadTimeout(120000);
                    connection.setRequestProperty("User-Agent", "NoorQuran-Android/1.0");
                    connection.setRequestProperty("Accept", "audio/*,*/*;q=0.8");
                    connection.connect();
                    int code = connection.getResponseCode();
                    if (code < 200 || code >= 300) throw new Exception("HTTP " + code);
                    long written = 0;
                    try (java.io.InputStream in = connection.getInputStream();
                         java.io.FileOutputStream out = new java.io.FileOutputStream(temp)) {
                        byte[] buffer = new byte[32768];
                        int count;
                        while ((count = in.read(buffer)) != -1) {
                            out.write(buffer, 0, count);
                            written += count;
                        }
                        out.flush();
                        out.getFD().sync();
                    }
                    if (written <= 0 || !temp.isFile() || temp.length() <= 0) throw new Exception("Empty audio response");
                    if (target.exists() && !target.delete()) throw new Exception("Cannot replace old audio file");
                    if (!temp.renameTo(target)) {
                        try (java.io.InputStream in = new java.io.FileInputStream(temp);
                             java.io.FileOutputStream out = new java.io.FileOutputStream(target)) {
                            byte[] buffer = new byte[32768];
                            int count;
                            while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
                            out.flush();
                            out.getFD().sync();
                        }
                        temp.delete();
                    }
                    prefs.edit().putString("voice_id", voiceId).putString("audio_url", audioUrl)
                        .putString("audio_file", target.getAbsolutePath())
                        .putString("download_status:" + voiceId, "success")
                        .remove("download_started:" + voiceId)
                        .remove("download_error:" + voiceId).apply();
                } catch (Exception e) {
                    android.util.Log.e("NoorQuran", "Adhan download failed", e);
                    prefs.edit().putString("download_status:" + voiceId, "error")
                        .remove("download_started:" + voiceId)
                        .putString("download_error:" + voiceId, e.getClass().getSimpleName() + ": " + e.getMessage()).apply();
                } finally {
                    if (connection != null) connection.disconnect();
                    if (temp.exists()) temp.delete();
                }
            }, "NoorAdhanDownload").start();
        }
        @JavascriptInterface public boolean hasNotificationPermission() {
            boolean runtimeGranted = Build.VERSION.SDK_INT < 33 ||
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
            return runtimeGranted && areAppNotificationsEnabled();
        }
        @JavascriptInterface public void openNotificationSettings() {
            runOnUiThread(() -> openAppNotificationSettings());
        }
        @JavascriptInterface public void requestNotificationPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT < 33 ||
                    checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
                    dispatchNotificationPermissionResult(areAppNotificationsEnabled());
                    if (!areAppNotificationsEnabled()) openAppNotificationSettings();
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
                    ensureFullScreenIntentAccess();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "تعذر إعداد مواقيت الأذان", Toast.LENGTH_SHORT).show();
                }
            });
        }
        @JavascriptInterface public boolean hasExactAlarmPermission() {
            if (Build.VERSION.SDK_INT < 31) return true;
            try {
                AlarmManager alarms = (AlarmManager) getSystemService(ALARM_SERVICE);
                return alarms != null && alarms.canScheduleExactAlarms();
            } catch (Exception e) {
                return false;
            }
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
            java.io.File cached = new java.io.File(getFilesDir(), "adhan-" + voiceId + ".mp3");
            android.content.SharedPreferences.Editor editor = getSharedPreferences("noor_adhan", MODE_PRIVATE).edit()
                .putString("voice_id", voiceId).putString("audio_url", audioUrl);
            if (cached.isFile()) editor.putString("audio_file", cached.getAbsolutePath());
            else editor.remove("audio_file");
            editor.apply();
        }
        @JavascriptInterface public String scheduleAdhanOfflineTest() {
            if (!areNotificationsFullyEnabled()) return "notifications_disabled";
            android.content.SharedPreferences prefs = getSharedPreferences("noor_adhan", MODE_PRIVATE);
            // The APK includes a CC0 fallback recording in res/raw, so the offline test
            // remains available even when the optional voice library has not been downloaded.

            AlarmManager manager = (AlarmManager) getSystemService(ALARM_SERVICE);
            if (manager == null) return "alarm_unavailable";
            long at = System.currentTimeMillis() + 30000L;
            Intent test = new Intent(MainActivity.this, AdhanAlarmReceiver.class);
            test.putExtra("prayer_name", "تجربة الأذان");
            test.putExtra("prayer_id", "offline_test");
            test.putExtra("play_adhan", true);
            test.putExtra("prayer_timestamp", at);
            PendingIntent pending = PendingIntent.getBroadcast(MainActivity.this, 881042, test,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            manager.cancel(pending);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                if (Build.VERSION.SDK_INT >= 31 && !manager.canScheduleExactAlarms()) {
                    manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
                    return "scheduled_approx";
                }
                manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
            } else {
                manager.setExact(AlarmManager.RTC_WAKEUP, at, pending);
            }
            return "scheduled_exact";
        }
        @JavascriptInterface public void playAdhanNow() {
            runOnUiThread(() -> {
                Intent service = new Intent(MainActivity.this, AdhanPlaybackService.class);
                service.setAction(AdhanPlaybackService.ACTION_PLAY);
                service.putExtra("prayer_name", "تجربة الأذان");
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(service);
                else startService(service);
            });
        }
        @JavascriptInterface public void stopAdhan() {
            stopService(new android.content.Intent(MainActivity.this, AdhanPlaybackService.class));
        }
    }


    private void ensureFullScreenIntentAccess() {
        if (Build.VERSION.SDK_INT < 34) return;
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager == null || manager.canUseFullScreenIntent()) return;
        new AlertDialog.Builder(this)
            .setTitle("فعّل شاشة الأذان بملء الشاشة")
            .setMessage("حتى تظهر واجهة الأذان الكبيرة عند دخول وقت الصلاة والهاتف مقفل، اسمح لتطبيق نور القرآن باستخدام تنبيهات ملء الشاشة.")
            .setPositiveButton("فتح الإعدادات", (dialog, which) -> {
                try {
                    Intent intent = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                        Uri.parse("package:" + getPackageName()));
                    startActivity(intent);
                } catch (Exception e) {
                    Toast.makeText(this, "يمكنك تفعيل صلاحية ملء الشاشة من إعدادات التطبيق", Toast.LENGTH_LONG).show();
                }
            })
            .setNegativeButton("لاحقاً", (dialog, which) -> dialog.dismiss())
            .show();
    }

    private boolean hasLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
            checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean areAppNotificationsEnabled() {
        if (Build.VERSION.SDK_INT >= 24) {
            NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            return manager != null && manager.areNotificationsEnabled();
        }
        return true;
    }

    private void showFirstNotificationPromptIfNeeded() {
        android.content.SharedPreferences prefs = getSharedPreferences("noor_first_run", MODE_PRIVATE);
        if (prefs.getBoolean("notification_prompt_shown", false) || areNotificationsFullyEnabled()) return;
        prefs.edit().putBoolean("notification_prompt_shown", true).apply();
        new AlertDialog.Builder(this)
            .setTitle("فعّل إشعارات نور القرآن")
            .setMessage("اسمح للتطبيق بإرسال تنبيهات مواقيت الصلاة والأذان. يمكنك تغيير هذا الاختيار لاحقاً من إعدادات الهاتف.")
            .setPositiveButton("تفعيل جميع الإشعارات", (dialog, which) -> {
                if (Build.VERSION.SDK_INT >= 33 &&
                    checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 101);
                } else if (!areAppNotificationsEnabled()) {
                    openAppNotificationSettings();
                } else {
                    dispatchNotificationPermissionResult(true);
                }
            })
            .setNegativeButton("لاحقاً", (dialog, which) -> dialog.dismiss())
            .setCancelable(false)
            .show();
    }

    private boolean areNotificationsFullyEnabled() {
        return (Build.VERSION.SDK_INT < 33 ||
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
            && areAppNotificationsEnabled();
    }

    private void showNotificationSettingsDialog() {
        new AlertDialog.Builder(this)
            .setTitle("الإشعارات ما زالت غير مفعّلة")
            .setMessage("باش توصلك تنبيهات الصلاة، افتح إعدادات نور القرآن واسمح بالإشعارات.")
            .setPositiveButton("فتح الإعدادات", (dialog, which) -> openAppNotificationSettings())
            .setNegativeButton("لاحقاً", (dialog, which) -> dialog.dismiss())
            .show();
    }

    private void openAppNotificationSettings() {
        try {
            Intent intent = new Intent();
            if (Build.VERSION.SDK_INT >= 26) {
                intent.setAction(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
            } else {
                intent.setAction(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + getPackageName()));
            }
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, "افتح إعدادات التطبيق وفعّل الإشعارات", Toast.LENGTH_LONG).show();
        }
    }

    private void dispatchLocationPermissionResult(boolean granted) {
        if (pendingGeoCallback != null) {
            pendingGeoCallback.invoke(pendingGeoOrigin, granted, false);
            pendingGeoCallback = null;
            pendingGeoOrigin = null;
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
            boolean granted = (Build.VERSION.SDK_INT < 33 ||
                (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED))
                && areAppNotificationsEnabled();
            dispatchNotificationPermissionResult(granted);
            if (!granted) showNotificationSettingsDialog();
        } else if (requestCode == 102) {
            dispatchLocationPermissionResult(hasLocationPermission());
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
