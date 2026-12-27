package com.noorquran.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

public class AdhanAlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        Intent service = new Intent(context, AdhanPlaybackService.class);
        service.setAction(AdhanPlaybackService.ACTION_PLAY);
        service.putExtra("prayer_name", intent.getStringExtra("prayer_name"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(service);
        else context.startService(service);
    }
}
