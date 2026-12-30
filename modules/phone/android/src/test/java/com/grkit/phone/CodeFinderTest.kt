package com.grkit.phone

import com.google.zxing.BarcodeFormat
import com.google.zxing.MultiFormatWriter
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Random

private const val SIDE = 900
private val SQUARE = setOf(BarcodeFormat.QR_CODE, BarcodeFormat.AZTEC, BarcodeFormat.DATA_MATRIX)
private val CODES = mapOf(
  BarcodeFormat.QR_CODE to "https://exemplo.com/ação",
  BarcodeFormat.DATA_MATRIX to "PECA-0042",
  BarcodeFormat.AZTEC to "Bilhete 77",
  BarcodeFormat.PDF_417 to "CNH de teste 123",
  BarcodeFormat.EAN_13 to "7891000315507",
  BarcodeFormat.EAN_8 to "96385074",
  BarcodeFormat.UPC_A to "036000291452",
  BarcodeFormat.UPC_E to "01234565",
  BarcodeFormat.CODE_39 to "GRKIT-39",
  BarcodeFormat.CODE_93 to "GRKIT93",
  BarcodeFormat.CODE_128 to "Grkit 128",
  BarcodeFormat.CODABAR to "A1234567B",
  BarcodeFormat.ITF to "34196166700000123451101234567880057123457000",
)

/** The code inside a larger picture, with uneven light and noise. */
private fun picture(text: String, format: BarcodeFormat, inverted: Boolean = false): GrayPicture {
  val square = format in SQUARE
  val code = MultiFormatWriter().encode(text, format, if (square) 300 else 500, if (square) 300 else 160)
  val random = Random(7)
  val left = (SIDE - code.width) / 2
  val top = (SIDE - code.height) / 2
  val pixels = ByteArray(SIDE * SIDE) {
    val column = it % SIDE - left
    val row = it / SIDE - top
    val dark = column in 0 until code.width && row in 0 until code.height && code.get(column, row)
    ((if (dark != inverted) 40 else 200) * (0.75 + 0.25 * (it % SIDE) / SIDE) + random.nextInt(16)).toInt().toByte()
  }

  return GrayPicture(pixels, SIDE, SIDE)
}

class CodeFinderTest {
  private val finder = CodeFinder()

  @Test
  fun `reads every format, upright and turned`() = CODES.forEach { (format, text) ->
    val expected = if (format == BarcodeFormat.CODABAR) "1234567" else text
    val upright = picture(text, format)
    listOf(upright, upright.quarterTurn()).forEach {
      val found = finder.find(it, several = false).map(FoundCode::text)
      // UPC-A is EAN-13 with a leading zero, both names are right.
      assertTrue("$format read $found", found == listOf(expected) || found == listOf("0$expected"))
    }
  }

  @Test
  fun `reads light on dark`() {
    val found = finder.find(picture("claro no escuro", BarcodeFormat.QR_CODE, inverted = true), several = false)
    assertEquals(listOf(FoundCode("claro no escuro", "QR_CODE")), found)
  }

  @Test
  fun `finds nothing in a blank picture`() {
    assertEquals(emptyList<FoundCode>(), finder.find(GrayPicture(ByteArray(200 * 200), 200, 200), several = true))
  }
}
