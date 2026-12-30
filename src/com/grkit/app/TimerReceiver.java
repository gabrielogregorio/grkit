package com.grkit.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;

/** Rings a countdown through the system alarm clock, so it fires with the screen off or the app closed. */
public class TimerReceiver extends BroadcastReceiver {
    private static final String CHANNEL = "timer";
    private static final String RING = "com.grkit.app.RING";
    private static final String STOP = "com.grkit.app.STOP";
    private static final int NOTIFICATION_BASE = 1000;
    private static final long RING_LIMIT_MS = 120000;

    static boolean schedule(Context context, int id, long atMs, String label) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        if (Build.VERSION.SDK_INT >= 31 && !alarms.canScheduleExactAlarms()) {
            return false;
        }
        PendingIntent open = PendingIntent.getActivity(context, 0, new Intent(context, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        alarms.setAlarmClock(new AlarmManager.AlarmClockInfo(atMs, open), pending(context, RING, id, label));

        return true;
    }

    static void cancel(Context context, int id) {
        context.getSystemService(AlarmManager.class).cancel(pending(context, RING, id, ""));
        context.getSystemService(NotificationManager.class).cancel(NOTIFICATION_BASE + id);
    }

    private static PendingIntent pending(Context context, String action, int id, String label) {
        Intent intent = new Intent(context, TimerReceiver.class).setAction(action).putExtra("id", id).putExtra("label", label);

        return PendingIntent.getBroadcast(context, id, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        int id = intent.getIntExtra("id", 0);
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        if (STOP.equals(intent.getAction())) {
            notifications.cancel(NOTIFICATION_BASE + id);
            return;
        }
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Timer terminado", NotificationManager.IMPORTANCE_HIGH);
        channel.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
            new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        channel.enableVibration(true);
        notifications.createNotificationChannel(channel);
        PendingIntent stop = pending(context, STOP, id, "");
        Notification notification = new Notification.Builder(context, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("Tempo esgotado")
            .setContentText(intent.getStringExtra("label"))
            .setCategory(Notification.CATEGORY_ALARM)
            .setContentIntent(PendingIntent.getActivity(context, 0, new Intent(context, MainActivity.class), PendingIntent.FLAG_IMMUTABLE))
            .setDeleteIntent(stop)
            .addAction(new Notification.Action.Builder(null, "Parar", stop).build())
            .setTimeoutAfter(RING_LIMIT_MS)
            .setAutoCancel(true)
            .build();
        notification.flags |= Notification.FLAG_INSISTENT;
        notifications.notify(NOTIFICATION_BASE + id, notification);
    }
}
