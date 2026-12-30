package com.grkit.phone

import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject

private const val LONGEST_SIDE = 2400

/** Every code in a chosen picture, as JSON. Null when the picture does not open. */
fun codesInPicture(context: Context, uri: Uri): String? {
  val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return null
  val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
  BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
  val options = BitmapFactory.Options()
  options.inSampleSize = generateSequence(1) { it * 2 }.first { maxOf(bounds.outWidth, bounds.outHeight) / it <= LONGEST_SIDE }
  val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options) ?: return null
  val codes = CodeFinder().find(bitmap.grayPicture(), several = true)
  bitmap.recycle()

  return JSONArray(codes.map { JSONObject().put("text", it.text).put("format", it.format) }).toString()
}
