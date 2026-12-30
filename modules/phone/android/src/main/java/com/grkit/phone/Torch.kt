package com.grkit.phone

import android.content.Context
import android.hardware.camera2.CameraAccessException
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import androidx.camera.core.Camera

/** The flash as a lamp. While a camera is open Android only gives the flash to it. */
object Torch {
  @Volatile
  private var open: Camera? = null

  @Volatile
  var isLit = false
    private set

  fun cameraOpened(camera: Camera) {
    open = camera
    if (isLit && camera.cameraInfo.hasFlashUnit()) {
      camera.cameraControl.enableTorch(true)
    }
  }

  fun cameraClosed() {
    open = null
  }

  /** Tells whether there was a flash to answer. */
  fun set(context: Context, on: Boolean): Boolean {
    isLit = on
    val camera = open
    if (camera != null && camera.cameraInfo.hasFlashUnit()) {
      camera.cameraControl.enableTorch(on)

      return true
    }

    return setAlone(context.getSystemService(CameraManager::class.java), on)
  }

  private fun setAlone(cameras: CameraManager, on: Boolean): Boolean = try {
    val id = cameras.cameraIdList.firstOrNull {
      cameras.getCameraCharacteristics(it).get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
    }
    id?.let { cameras.setTorchMode(it, on) } != null
  } catch (_: CameraAccessException) {
    false
  } catch (_: IllegalArgumentException) {
    false
  }
}
