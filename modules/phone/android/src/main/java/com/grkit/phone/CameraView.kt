package com.grkit.phone

import android.annotation.SuppressLint
import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CaptureRequest
import android.util.Size
import androidx.annotation.OptIn
import androidx.camera.camera2.interop.Camera2CameraControl
import androidx.camera.camera2.interop.Camera2CameraInfo
import androidx.camera.camera2.interop.CaptureRequestOptions
import androidx.camera.camera2.interop.ExperimentalCamera2Interop
import androidx.camera.core.Camera
import androidx.camera.core.CameraInfo
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.ExecutionException
import java.util.concurrent.Executors

/** Camera picture that also reads codes or follows a blinking light, without the frames ever crossing to the page. */
@SuppressLint("ViewConstructor")
@OptIn(ExperimentalCamera2Interop::class)
class CameraView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override val shouldUseAndroidLayout = true

  /** Camera2 id, or empty for the main one at the back. */
  var cameraId = ""

  /** `codes`, `light`, or empty for the picture alone. */
  var reads = ""

  private val onReady by EventDispatcher<Map<String, Any>>()
  private val onFailed by EventDispatcher<Map<String, Any>>()
  private val onCode by EventDispatcher<Map<String, Any>>()
  private val onLight by EventDispatcher<Map<String, Any>>()

  private val picture = PreviewView(context).apply { implementationMode = PreviewView.ImplementationMode.COMPATIBLE }
  private val worker = Executors.newSingleThreadExecutor()
  private val finder = CodeFinder()
  private var provider: ProcessCameraProvider? = null
  private var camera: Camera? = null
  private var useCases = emptyArray<androidx.camera.core.UseCase>()
  private var opened: Pair<String, String>? = null
  private var closed = false
  private var zoom = 1f
  private var frames = 0
  private var bright = 0.0
  private var exposure = 0

  init {
    addView(picture, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
  }

  /** Called after the page set the properties; opens again only when the camera or the reading changed. */
  fun open() {
    val wanted = Pair(cameraId, reads)
    if (closed || opened == wanted) {
      return
    }
    opened = wanted
    val future = ProcessCameraProvider.getInstance(context)
    future.addListener({
      try {
        provider = future.get()
        if (!closed && opened == wanted) {
          bind(future.get())
        }
      } catch (error: ExecutionException) {
        fail(error)
      } catch (error: IllegalArgumentException) {
        fail(error)
      } catch (error: IllegalStateException) {
        fail(error)
      }
    }, ContextCompat.getMainExecutor(context))
  }

  private fun fail(error: Exception) {
    opened = null
    onFailed(mapOf("message" to (error.cause ?: error).message.orEmpty()))
  }

  private fun idOf(info: CameraInfo): String = Camera2CameraInfo.from(info).cameraId

  private fun bind(cameras: ProcessCameraProvider) {
    release()
    val owner = appContext.currentActivity as? LifecycleOwner ?: throw IllegalStateException("no activity")
    val known = cameras.availableCameraInfos
    val chosen = known.firstOrNull { idOf(it) == cameraId }
      ?: known.filter { it.lensFacing == CameraSelector.LENS_FACING_BACK }.minByOrNull { idOf(it).toIntOrNull() ?: Int.MAX_VALUE }
      ?: known.firstOrNull()
      ?: throw IllegalStateException("no camera")
    val preview = Preview.Builder().build().also { it.surfaceProvider = picture.surfaceProvider }
    val cases = if (reads.isEmpty()) arrayOf(preview) else arrayOf(preview, analysis())
    val bound = cameras.bindToLifecycle(owner, chosen.cameraSelector, *cases)
    useCases = arrayOf(*cases)
    camera = bound
    exposure = 0
    bright = 0.0
    if (reads == LIGHT) {
      shortenExposure(bound)
    }
    Torch.cameraOpened(bound)
    bound.cameraControl.setZoomRatio(zoom)
    onReady(
      mapOf(
        "id" to idOf(chosen),
        "front" to (chosen.lensFacing == CameraSelector.LENS_FACING_FRONT),
        "torch" to bound.cameraInfo.hasFlashUnit(),
        "maxZoom" to (bound.cameraInfo.zoomState.value?.maxZoomRatio ?: 1f),
        "cameras" to known.map {
          mapOf("id" to idOf(it), "front" to (it.lensFacing == CameraSelector.LENS_FACING_FRONT))
        },
      ),
    )
  }

  private fun analysis(): ImageAnalysis {
    val size = if (reads == CODES) CODE_SIZE else LIGHT_SIZE
    val strategy = ResolutionStrategy(size, ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER)
    val analysis = ImageAnalysis.Builder()
      .setResolutionSelector(ResolutionSelector.Builder().setResolutionStrategy(strategy).build())
      .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
      .build()
    val read = if (reads == CODES) ::readCodes else ::readLight
    analysis.setAnalyzer(worker) { image -> image.use { read(it) } }

    return analysis
  }

  /** Every other frame looks only at the middle in full detail, for small or dense codes. */
  private fun readCodes(image: ImageProxy) {
    frames += 1
    val part = if (frames % 2 == 1) 0.6 else 1.0
    finder.find(image.grayPicture(part, CODE_LONG_SIDE), several = false).firstOrNull()?.let {
      onCode(mapOf("text" to it.text, "format" to it.format))
    }
  }

  private fun readLight(image: ImageProxy) {
    val grid = LightGrid.of(image)
    bright += (grid.mean - bright) * 0.05
    val current = camera
    if (bright > TOO_BRIGHT && exposure < EXPOSURES_NS.lastIndex && current != null) {
      // Daylight: shorten the exposure, or the lamp would vanish in white.
      exposure += 1
      bright = 0.0
      post { shortenExposure(current) }
    }
    onLight(mapOf("cells" to grid.encode(), "time" to image.imageInfo.timestamp / 1e6))
  }

  /** Short and fixed, so the lamp stands out and the camera does not adapt to each flash. */
  private fun shortenExposure(target: Camera) {
    val info = Camera2CameraInfo.from(target.cameraInfo)
    val times = info.getCameraCharacteristic(CameraCharacteristics.SENSOR_INFO_EXPOSURE_TIME_RANGE) ?: return
    val gains = info.getCameraCharacteristic(CameraCharacteristics.SENSOR_INFO_SENSITIVITY_RANGE) ?: return
    val options = CaptureRequestOptions.Builder()
      .setCaptureRequestOption(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_OFF)
      .setCaptureRequestOption(CaptureRequest.SENSOR_EXPOSURE_TIME, times.clamp(EXPOSURES_NS[exposure]))
      .setCaptureRequestOption(CaptureRequest.SENSOR_SENSITIVITY, gains.clamp(LIGHT_GAIN))
      .build()
    Camera2CameraControl.from(target.cameraControl).setCaptureRequestOptions(options)
  }

  fun setZoom(ratio: Float) {
    zoom = maxOf(1f, ratio)
    camera?.cameraControl?.setZoomRatio(zoom)
  }

  private fun release() {
    if (camera != null) {
      Torch.cameraClosed()
      provider?.unbind(*useCases)
      camera = null
    }
  }

  fun close() {
    closed = true
    release()
    worker.shutdown()
  }

  private companion object {
    const val CODES = "codes"
    const val LIGHT = "light"
    const val CODE_LONG_SIDE = 1280
    const val TOO_BRIGHT = 170
    const val LIGHT_GAIN = 400
    val CODE_SIZE = Size(1920, 1080)
    val LIGHT_SIZE = Size(640, 480)
    val EXPOSURES_NS = longArrayOf(8_300_000, 2_000_000, 500_000)
  }
}
