package com.grkit.phone

import com.google.zxing.BarcodeFormat
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.LuminanceSource
import com.google.zxing.MultiFormatReader
import com.google.zxing.NotFoundException
import com.google.zxing.common.GlobalHistogramBinarizer
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.multi.GenericMultipleBarcodeReader
import java.util.EnumSet

data class FoundCode(val text: String, val format: String)

/** Brightness of each pixel, row by row, one byte each. */
class GrayPicture(private val pixels: ByteArray, width: Int, height: Int) : LuminanceSource(width, height) {
  override fun getRow(y: Int, row: ByteArray?): ByteArray {
    val line = if (row != null && row.size >= width) row else ByteArray(width)
    System.arraycopy(pixels, y * width, line, 0, width)

    return line
  }

  override fun getMatrix(): ByteArray = pixels

  fun quarterTurn(): GrayPicture {
    val turned = ByteArray(pixels.size)
    for (y in 0 until height) {
      for (x in 0 until width) {
        turned[x * height + height - 1 - y] = pixels[y * width + x]
      }
    }

    return GrayPicture(turned, height, width)
  }
}

/** Finds 1D and 2D codes in a picture. No Android classes, so it is tested on the JVM. */
class CodeFinder {
  private val hints = mapOf(
    DecodeHintType.TRY_HARDER to true,
    DecodeHintType.ALSO_INVERTED to true,
    DecodeHintType.POSSIBLE_FORMATS to EnumSet.allOf(BarcodeFormat::class.java),
  )
  private val reader = MultiFormatReader().apply { setHints(hints) }

  /** With [several] it looks for every code in the picture, which is slower. */
  fun find(picture: GrayPicture, several: Boolean): List<FoundCode> =
    search(picture, several).ifEmpty { search(picture.quarterTurn(), several) }

  private fun search(picture: GrayPicture, several: Boolean): List<FoundCode> {
    val local = BinaryBitmap(HybridBinarizer(picture))
    if (several) {
      try {
        return GenericMultipleBarcodeReader(reader).decodeMultiple(local, hints)
          .map { FoundCode(it.text, it.barcodeFormat.name) }
          .distinctBy { it.text }
      } catch (_: NotFoundException) {
        // Falls through to the single search with the other threshold.
      }
    }

    return listOf(local, BinaryBitmap(GlobalHistogramBinarizer(picture))).firstNotNullOfOrNull(::readOne).let(::listOfNotNull)
  }

  private fun readOne(bitmap: BinaryBitmap): FoundCode? = try {
    reader.decodeWithState(bitmap).let { FoundCode(it.text, it.barcodeFormat.name) }
  } catch (_: NotFoundException) {
    null
  } finally {
    reader.reset()
  }
}
