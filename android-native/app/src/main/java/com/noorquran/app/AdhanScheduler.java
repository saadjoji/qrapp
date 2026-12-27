package com.noorquran.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

public final class AdhanScheduler {
    private AdhanScheduler() {}

    public static void schedule(Context context, JSONArray items) {
        context.getSharedPreferences("noor_adhan", Context.MODE_PRIVATE)
            .edit().putString("schedule_json", items.toString()).apply();
        scheduleSaved(context, items);
    }

    public static void scheduleSaved(Context context) {
        String raw = context.getSharedPreferences("noor_adhan", Context.MODE_PRIVATE)
            .getString("schedule_json", "[]");
        try { scheduleSaved(context, new JSONArray(raw)); }
        catch (Exception ignored) { }
    }

    private static void scheduleSaved(Context context, JSONArray items) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;
        long now = System.currentTimeMillis();
        for (int i = 0; i < items.length(); i++) {
            try {
                JSONObject item = items.getJSONObject(i);
                long at = item.optLong("timestamp", 0L);
                if (at <= now) continue;
                String prayerId = item.optString("prayerId", "prayer" + i);
                String prayerName = item.optString("prayerName", "الصلاة");
                int requestCode = (prayerId + "_" + at).hashCode();
                Intent intent = new Intent(context, AdhanAlarmReceiver.class);
                intent.putExtra("prayer_name", prayerName);
                intent.putExtra("prayer_id", prayerId);
                PendingIntent pending = PendingIntent.getBroadcast(
                    context, requestCode, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    if (Build.VERSION.SDK_INT >= 31 && !manager.canScheduleExactAlarms()) {
                        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
                    } else {
                        manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
                    }
                } else {
                    manager.setExact(AlarmManager.RTC_WAKEUP, at, pending);
                }
            } catch (Exception ignored) { }
        }
    }
}
