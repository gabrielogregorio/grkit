package com.grkit.phone

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.os.Environment
import android.provider.MediaStore
import java.io.IOException

/** Saves in Downloads/GRKit and offers to share. Tells whether it was saved. */
fun saveToDownloads(context: Context, name: String, mimeType: String, content: ByteArray): Boolean {
  val values = ContentValues().apply {
    put(MediaStore.MediaColumns.DISPLAY_NAME, name)
    put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
    put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/GRKit")
  }
  val uri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return false
  try {
    context.contentResolver.openOutputStream(uri)?.use { it.write(content) } ?: return false
  } catch (_: IOException) {
    return false
  }
  val share = Intent(Intent.ACTION_SEND).setType(mimeType).putExtra(Intent.EXTRA_STREAM, uri)
    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
  context.startActivity(Intent.createChooser(share, "Salvo em Downloads/GRKit").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))

  return true
}
