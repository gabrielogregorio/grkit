package com.grkit.phone

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import org.json.JSONObject

/** Opens the app, on the page of a tool when there is one. */
fun openAppIntent(context: Context, tool: String? = null): Intent {
  val intent = if (tool == null) {
    context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent(Intent.ACTION_MAIN)
  } else {
    Intent(Intent.ACTION_VIEW, Uri.parse("grkit:///$tool"))
  }

  return intent.setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
}

fun openAppPending(context: Context, code: Int = 0, tool: String? = null): PendingIntent =
  PendingIntent.getActivity(context, code, openAppIntent(context, tool), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

/** JSON has no NaN nor infinity. */
fun finite(value: Double): Any = if (value.isFinite()) value else JSONObject.NULL

fun finite(value: Float): Any = finite(value.toDouble())
