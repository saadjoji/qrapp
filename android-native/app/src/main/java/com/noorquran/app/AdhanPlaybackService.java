package com.noorquran.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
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
        String url = prefs.getString("audio_url", "");
        String file = prefs.getString("audio_file", "");
        if (url.isEmpty() && (file.isEmpty() || !new java.io.File(file).isFile())) { stopSelf(); return; }
        try {
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            if (!file.isEmpty() && new java.io.File(file).isFile()) player.setDataSource(file);
            else player.setDataSource(url);
            player.setOnCompletionListener(mp -> stopPlayback());
            player.setOnErrorListener((mp, what, extra) -> { stopPlayback(); return true; });
            player.setOnPreparedListener(MediaPlayer::start);
            player.prepareAsync();
        } catch (Exception e) {
            stopPlayback();
        }
    }

    private Notification buildNotification(String prayer) {
        Intent stop = new Intent(this, AdhanPlaybackService.class).setAction(ACTION_STOP);
        PendingIntent stopPending = PendingIntent.getService(this, 42, stop,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL_ID) : new Notification.Builder(this);
        return builder.setSmallIcon(android.R.drawable.ic_lock_silent_mode_off)
            .setContentTitle("حان وقت صلاة " + (prayer == null ? "" : prayer))
            .setContentText("يُشغّل الأذان الآن")
            .setOngoing(true)
            .addAction(android.R.drawable.ic_media_pause, "إيقاف الأذان", stopPending)
            .build();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "تشغيل الأذان",
                NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("إشعار مستمر أثناء تشغيل الأذان");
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
