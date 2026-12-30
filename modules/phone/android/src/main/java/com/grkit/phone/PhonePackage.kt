package com.grkit.phone

import android.content.Context
import android.view.KeyEvent
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityHandler

/** The volume keys, while a tool asks for them. */
object VolumeKeys {
  @Volatile
  var onPress: ((up: Boolean) -> Unit)? = null

  fun isWanted(keyCode: Int): Boolean =
    onPress != null && (keyCode == KeyEvent.KEYCODE_VOLUME_UP || keyCode == KeyEvent.KEYCODE_VOLUME_DOWN)
}

class PhonePackage : Package {
  override fun createReactActivityHandlers(activityContext: Context): List<ReactActivityHandler> = listOf(
    object : ReactActivityHandler {
      override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (!VolumeKeys.isWanted(keyCode)) {
          return false
        }
        if (event?.repeatCount == 0) {
          VolumeKeys.onPress?.invoke(keyCode == KeyEvent.KEYCODE_VOLUME_UP)
        }

        return true
      }

      override fun onKeyUp(keyCode: Int, event: KeyEvent?): Boolean = VolumeKeys.isWanted(keyCode)
    },
  )
}
