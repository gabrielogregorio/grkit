package com.grkit.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import java.util.Locale;

/** Keeps the process in the foreground while a trip records with the screen off. */
public class TripService extends Service {
    private static final String CHANNEL = "trip";
    private static final int NOTIFICATION_ID = 1;
    private static final long REFRESH_MS = 5000;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable refresher = new Runnable() {
        @Override
        public void run() {
            getSystemService(NotificationManager.class).notify(NOTIFICATION_ID, build());
            handler.postDelayed(this, REFRESH_MS);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel(CHANNEL, "Viagem em gravação", NotificationManager.IMPORTANCE_LOW));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startForeground(NOTIFICATION_ID, build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        if (!GpsEngine.get(this).isTripActive()) {
            stopSelf();

            return START_NOT_STICKY;
        }
        handler.removeCallbacks(refresher);
        handler.postDelayed(refresher, REFRESH_MS);

        return START_NOT_STICKY;
    }

    private Notification build() {
        GpsEngine engine = GpsEngine.get(this);
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);

        return new Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle("Gravando viagem")
            .setContentText(String.format(new Locale("pt", "BR"), "%.0f km/h · %.2f km", engine.lastSpeed() * 3.6, engine.tripDistance() / 1000))
            .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .build();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(refresher);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
