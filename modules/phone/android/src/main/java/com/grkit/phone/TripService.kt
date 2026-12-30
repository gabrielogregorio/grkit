package com.grkit.phone

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import java.util.Locale

/** Keeps the process in the foreground while a trip records with the screen off. */
class TripService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private val refresher = object : Runnable {
    override fun run() {
      getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, build())
      handler.postDelayed(this, REFRESH_MS)
    }
  }

  override fun onCreate() {
    super.onCreate()
    getSystemService(NotificationManager::class.java)
      .createNotificationChannel(NotificationChannel(CHANNEL, "Viagem em gravação", NotificationManager.IMPORTANCE_LOW))
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    startForeground(NOTIFICATION_ID, build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
    if (GpsEngine.get(this).isTripActive) {
      handler.removeCallbacks(refresher)
      handler.postDelayed(refresher, REFRESH_MS)
    } else {
      stopSelf()
    }

    return START_NOT_STICKY
  }

  private fun build(): Notification {
    val engine = GpsEngine.get(this)
    val text = String.format(PORTUGUESE, "%.0f km/h · %.2f km", engine.lastSpeed * 3.6, engine.tripDistance / 1000)

    return Notification.Builder(this, CHANNEL)
      .setSmallIcon(android.R.drawable.ic_menu_mylocation)
      .setContentTitle("Gravando viagem")
      .setContentText(text)
      .setContentIntent(openAppPending(this))
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .build()
  }

  override fun onDestroy() {
    handler.removeCallbacks(refresher)
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private companion object {
    const val CHANNEL = "trip"
    const val NOTIFICATION_ID = 1
    const val REFRESH_MS = 5000L
    val PORTUGUESE: Locale = Locale.forLanguageTag("pt-BR")
  }
}
