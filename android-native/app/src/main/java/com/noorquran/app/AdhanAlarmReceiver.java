package com.noorquran.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

public class AdhanAlarmReceiver extends BroadcastReceiver {
    private static final String CHANNEL_ID = "noor_prayer_alerts";

    @Override public void onReceive(Context context, Intent intent) {
        String prayerName = intent.getStringExtra("prayer_name");
        if (intent.getBooleanExtra("play_adhan", false)) {
            Intent service = new Intent(context, AdhanPlaybackService.class);
            service.setAction(AdhanPlaybackService.ACTION_PLAY);
            service.putExtra("prayer_name", prayerName);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(service);
            else context.startService(service);
            return;
        }
        showPrayerNotification(context, prayerName, intent.getStringExtra("prayer_id"),
            intent.getLongExtra("prayer_timestamp", System.currentTimeMillis()));
    }

    private void showPrayerNotification(Context context, String prayerName, String prayerId, long timestamp) {
        if (Build.VERSION.SDK_INT >= 33 &&
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null || !manager.areNotificationsEnabled()) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "تنبيهات مواقيت الصلاة",
                NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("تنبيه عند دخول وقت الصلاة");
            manager.createNotificationChannel(channel);
        }
        Intent openApp = new Intent(context, MainActivity.class);
        openApp.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(context, 9001, openApp,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(context, CHANNEL_ID) : new Notification.Builder(context);
        builder.setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("حان وقت صلاة " + (prayerName == null ? "" : prayerName))
            .setContentText("حيّ على الصلاة، حيّ على الفلاح")
            .setAutoCancel(true)
            .setContentIntent(contentIntent);
        if (Build.VERSION.SDK_INT < 26) builder.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        int notificationId = (String.valueOf(prayerId) + "_" + timestamp).hashCode();
        manager.notify(notificationId, builder.build());
    }
}
