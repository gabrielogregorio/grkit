package com.grkit.phone

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

/** Home screen widget: one button that turns one of the accessibility tools on and off. */
abstract class ToggleWidget(private val tool: ScreenTool) : AppWidgetProvider() {
  private fun build(context: Context): RemoteViews {
    val allowed = TapService.isEnabled
    val on = tool.isOn(context)
    val state = when {
      !allowed -> "Falta permitir"
      on -> "Ligado"
      else -> "Desligado"
    }
    val views = RemoteViews(context.packageName, R.layout.toggle_widget)
    views.setImageViewResource(R.id.icon, tool.icon)
    views.setTextViewText(R.id.label, context.getString(tool.label))
    views.setTextViewText(R.id.state, state)
    views.setInt(R.id.widget, "setBackgroundResource", if (on) R.drawable.widget_on else R.drawable.widget_off)
    views.setOnClickPendingIntent(R.id.widget, action(context, allowed))

    return views
  }

  /** While the service is off the tap opens the app, which explains how to allow it. */
  private fun action(context: Context, allowed: Boolean): PendingIntent {
    if (!allowed) {
      return openAppPending(context, tool.ordinal + 1, tool.page)
    }
    val toggle = Intent(context, javaClass).setAction(TOGGLE)

    return PendingIntent.getBroadcast(context, tool.ordinal, toggle, PendingIntent.FLAG_IMMUTABLE)
  }

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = refresh(context)

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (intent.action != TOGGLE) {
      return
    }
    if (TapService.isEnabled) {
      tool.toggle(context)
    } else {
      refresh(context)
    }
  }

  companion object {
    private const val TOGGLE = "com.grkit.phone.TOGGLE"

    fun refresh(context: Context) = listOf(TapWidget(), NightWidget()).forEach {
      AppWidgetManager.getInstance(context).updateAppWidget(ComponentName(context, it.javaClass), it.build(context))
    }
  }
}

class TapWidget : ToggleWidget(ScreenTool.TAPS)

class NightWidget : ToggleWidget(ScreenTool.NIGHT)
