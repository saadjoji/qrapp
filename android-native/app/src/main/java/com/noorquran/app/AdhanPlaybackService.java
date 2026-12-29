package com.noorquran.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.widget.RemoteViews;
import android.app.Service;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;

public class AdhanPlaybackService extends Service {
    public static final String ACTION_PLAY = "com.noorquran.app.PLAY_ADHAN";
    public static final String ACTION_STOP = "com.noorquran.app.STOP_ADHAN";
    private static final String CHANNEL_ID = "noor_adhan_playback";
    private MediaPlayer player;

    @Override public void onCreate() {
        super.onCreate();
        createChannel();
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopPlayback();
            return START_NOT_STICKY;
        }
        String prayer = intent == null ? "الصلاة" : intent.getStringExtra("prayer_name");
        startForeground(41, buildNotification(prayer));
        playSavedAudio();
        return START_NOT_STICKY;
    }

    private void playSavedAudio() {
        stopPlayerOnly();
        android.content.SharedPreferences prefs = getSharedPreferences("noor_adhan", MODE_PRIVATE);
        String file = prefs.getString("audio_file", "");
        // Prayer-time playback must use the downloaded local file. Never silently depend on
        // network streaming: the alarm may fire while the phone is offline.
        try {
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            java.io.File cached = file.isEmpty() ? null : new java.io.File(file);
            if (cached != null && cached.isFile() && cached.length() > 0) {
                player.setDataSource(file);
                player.setOnPreparedListener(MediaPlayer::start);
                player.setOnCompletionListener(mp -> stopPlayback());
                player.setOnErrorListener((mp, what, extra) -> { stopPlayback(); return true; });
                player.prepareAsync();
            } else {
                // Guaranteed offline fallback bundled inside the APK; no first-run download needed.
                try (android.content.res.AssetFileDescriptor afd =
                         getResources().openRawResourceFd(R.raw.adhan_default)) {
                    if (afd == null) throw new IllegalStateException("Bundled adhan audio is missing");
                    player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                }
                player.setOnPreparedListener(MediaPlayer::start);
                player.setOnCompletionListener(mp -> stopPlayback());
                player.setOnErrorListener((mp, what, extra) -> {
                    android.util.Log.e("NoorQuran", "Bundled adhan playback error: " + what + "/" + extra);
                    stopPlayback();
                    return true;
                });
                player.prepareAsync();
            }
        } catch (Exception e) {
            android.util.Log.e("NoorQuran", "Unable to play local adhan audio", e);
            stopPlayback();
        }
    }

    private Notification buildNotification(String prayer) {
        Intent openApp = new Intent(this, MainActivity.class);
        openApp.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openPending = PendingIntent.getActivity(this, 9002, openApp,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent fullScreen = new Intent(this, AdhanFullScreenActivity.class);
        fullScreen.putExtra("prayer_name", prayer == null ? "الصلاة" : prayer);
        fullScreen.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent fullScreenPending = PendingIntent.getActivity(this, 9003, fullScreen,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent stop = new Intent(this, AdhanPlaybackService.class).setAction(ACTION_STOP);
        PendingIntent stopPending = PendingIntent.getService(this, 42, stop,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        String title = "حان الآن وقت صلاة " + (prayer == null ? "" : prayer);
        String message = "حيّ على الصلاة، حيّ على الفلاح";
        RemoteViews compactCard = new RemoteViews(getPackageName(), R.layout.notification_adhan_small);
        compactCard.setTextViewText(R.id.adhan_notification_title, title);
        compactCard.setTextViewText(R.id.adhan_notification_body, message);
        RemoteViews expandedCard = new RemoteViews(getPackageName(), R.layout.notification_adhan_big);
        expandedCard.setTextViewText(R.id.adhan_notification_title, title);
        expandedCard.setTextViewText(R.id.adhan_notification_body, message);
        expandedCard.setTextViewText(R.id.adhan_notification_status,
            "أذان نور القرآن محفوظ على الهاتف ويعمل دون إنترنت");

        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL_ID) : new Notification.Builder(this);
        builder.setSmallIcon(android.R.drawable.ic_lock_silent_mode_off)
            .setCustomContentView(compactCard)
            .setCustomBigContentView(expandedCard)
            .setCustomHeadsUpContentView(compactCard)
            .setStyle(new Notification.DecoratedCustomViewStyle())
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentIntent(openPending)
            .setFullScreenIntent(fullScreenPending, true)
            .setOngoing(true)
            .addAction(android.R.drawable.ic_media_pause, "إيقاف الأذان", stopPending);
        if (Build.VERSION.SDK_INT < 26) {
            builder.setPriority(Notification.PRIORITY_MAX).setDefaults(Notification.DEFAULT_ALL);
        }
        return builder.build();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "تشغيل الأذان",
                NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("بطاقة تنبيه موسعة أثناء دخول وقت الصلاة وتشغيل الأذان");
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
    }

    private void stopPlayerOnly() {
        if (player != null) {
            try { if (player.isPlaying()) player.stop(); } catch (Exception ignored) { }
            player.release();
            player = null;
        }
    }

    private void stopPlayback() {
        stopPlayerOnly();
        stopForeground(true);
        stopSelf();
    }

    @Override public void onDestroy() {
        stopPlayerOnly();
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
