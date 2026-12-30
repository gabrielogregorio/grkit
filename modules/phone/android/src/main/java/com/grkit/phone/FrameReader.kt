package com.grkit.phone

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import androidx.camera.core.ImageProxy

/** The brightness plane of a camera frame, cut to the middle [part] and reduced to at most [longest] on a side. */
fun ImageProxy.grayPicture(part: Double, longest: Int): GrayPicture {
  val plane = planes[0]
  val cutWidth = (width * part).toInt()
  val cutHeight = (height * part).toInt()
  val step = maxOf(1, (maxOf(cutWidth, cutHeight) + longest - 1) / longest)
  val columns = cutWidth / step
  val rows = cutHeight / step
  val left = (width - cutWidth) / 2
  val top = (height - cutHeight) / 2
  val pixels = ByteArray(columns * rows)
  val buffer = plane.buffer
  for (row in 0 until rows) {
    val line = (top + row * step) * plane.rowStride
    for (column in 0 until columns) {
      pixels[row * columns + column] = buffer.get(line + (left + column * step) * plane.pixelStride)
    }
  }

  return GrayPicture(pixels, columns, rows)
}

/** Over white, because a code may have a transparent background. */
fun Bitmap.grayPicture(): GrayPicture {
  val flat = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
  Canvas(flat).run {
    drawColor(Color.WHITE)
    drawBitmap(this@grayPicture, 0f, 0f, null)
  }
  val colors = IntArray(width * height)
  flat.getPixels(colors, 0, width, 0, 0, width, height)
  flat.recycle()
  val pixels = ByteArray(colors.size) {
    val color = colors[it]
    ((Color.red(color) * 3 + Color.green(color) * 6 + Color.blue(color)) / 10).toByte()
  }

  return GrayPicture(pixels, width, height)
}

/** A frame as a small upright grid of brightness. */
class LightGrid(val cells: IntArray, val mean: Double) {
  /** One character per cell, shifted past the control characters, because a list of numbers per frame would be slow to cross. */
  fun encode(): String = String(CharArray(cells.size) { (cells[it] + FIRST_CHARACTER).toChar() })

  companion object {
    const val COLUMNS = 24
    const val ROWS = 32
    private const val FIRST_CHARACTER = 32

    /** Each cell is split in four and keeps the brightest part, so a far lamp survives. */
    private const val PARTS = 2

    fun of(image: ImageProxy): LightGrid {
      val turned = image.imageInfo.rotationDegrees % 180 != 0
      val across = (if (turned) ROWS else COLUMNS) * PARTS
      val down = (if (turned) COLUMNS else ROWS) * PARTS
      val means = averages(image, across, down)
      val cells = IntArray(COLUMNS * ROWS)
      for (row in 0 until down) {
        for (column in 0 until across) {
          val (x, y) = upright(column, row, across, down, image.imageInfo.rotationDegrees)
          val cell = y / PARTS * COLUMNS + x / PARTS
          cells[cell] = maxOf(cells[cell], means[row * across + column])
        }
      }

      return LightGrid(cells, means.average())
    }

    private fun averages(image: ImageProxy, across: Int, down: Int): IntArray {
      val plane = image.planes[0]
      val sums = IntArray(across * down)
      val counts = IntArray(across * down)
      for (y in 0 until image.height step 2) {
        val line = y * plane.rowStride
        val row = y * down / image.height * across
        for (x in 0 until image.width step 2) {
          val part = row + x * across / image.width
          sums[part] += plane.buffer.get(line + x * plane.pixelStride).toInt() and 0xFF
          counts[part] += 1
        }
      }

      return IntArray(sums.size) { sums[it] / maxOf(1, counts[it]) }
    }

    private fun upright(column: Int, row: Int, across: Int, down: Int, degrees: Int): Pair<Int, Int> = when (degrees) {
      90 -> Pair(down - 1 - row, column)
      180 -> Pair(across - 1 - column, down - 1 - row)
      270 -> Pair(row, across - 1 - column)
      else -> Pair(column, row)
    }
  }
}
