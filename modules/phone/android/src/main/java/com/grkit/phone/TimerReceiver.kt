package com.grkit.phone

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build

/** Rings a countdown through the system alarm clock, so it fires with the screen off or the app closed. */
class TimerReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getIntExtra("id", 0)
    if (intent.action == STOP) {
      notifications(context).cancel(NOTIFICATION_BASE + id)

      return
    }
    createChannel(context)
    val stop = pending(context, STOP, id, "")
    val notification = Notification.Builder(context, CHANNEL)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle("Tempo esgotado")
      .setContentText(intent.getStringExtra("label"))
      .setCategory(Notification.CATEGORY_ALARM)
      .setContentIntent(openAppPending(context))
      .setDeleteIntent(stop)
      .addAction(Notification.Action.Builder(null, "Parar", stop).build())
      .setTimeoutAfter(RING_LIMIT_MS)
      .setAutoCancel(true)
      .build()
    notification.flags = notification.flags or Notification.FLAG_INSISTENT
    notifications(context).notify(NOTIFICATION_BASE + id, notification)
  }

  companion object {
    private const val CHANNEL = "timer"
    private const val RING = "com.grkit.phone.RING"
    private const val STOP = "com.grkit.phone.STOP"
    private const val NOTIFICATION_BASE = 1000
    private const val RING_LIMIT_MS = 120_000L

    /** Tells whether Android accepted the exact alarm. */
    fun schedule(context: Context, id: Int, atMs: Long, label: String): Boolean {
      val alarms = context.getSystemService(AlarmManager::class.java)
      if (Build.VERSION.SDK_INT >= 31 && !alarms.canScheduleExactAlarms()) {
        return false
      }
      alarms.setAlarmClock(AlarmManager.AlarmClockInfo(atMs, openAppPending(context)), pending(context, RING, id, label))

      return true
    }

    fun cancel(context: Context, id: Int) {
      context.getSystemService(AlarmManager::class.java).cancel(pending(context, RING, id, ""))
      notifications(context).cancel(NOTIFICATION_BASE + id)
    }

    private fun notifications(context: Context) = context.getSystemService(NotificationManager::class.java)

    private fun createChannel(context: Context) {
      val channel = NotificationChannel(CHANNEL, "Timer terminado", NotificationManager.IMPORTANCE_HIGH)
      channel.setSound(
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(),
      )
      channel.enableVibration(true)
      notifications(context).createNotificationChannel(channel)
    }

    private fun pending(context: Context, action: String, id: Int, label: String): PendingIntent {
      val intent = Intent(context, TimerReceiver::class.java).setAction(action).putExtra("id", id).putExtra("label", label)

      return PendingIntent.getBroadcast(context, id, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
  }
}
