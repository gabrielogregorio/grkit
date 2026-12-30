package com.grkit.phone

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.ZonedDateTime

private fun at(moment: String) = ZonedDateTime.parse("$moment-03:00")

class NightPlanTest {
  private val on = NightPlan(enabled = true)

  @Test
  fun `off and manual`() {
    assertEquals(0.0, NightPlan().strength(at("2026-12-30T22:00:00")), 0.0)
    assertEquals(1.0, on.strength(at("2026-12-30T12:00:00")), 0.0)
  }

  @Test
  fun `hours fade in and out across midnight`() {
    val plan = on.copy(mode = NightPlan.HOURS)
    val expected = mapOf(
      "2026-12-30T19:59:59" to 0.0,
      "2026-12-30T20:15:00" to 0.5,
      "2026-12-31T00:30:00" to 1.0,
      "2026-12-31T05:45:00" to 0.5,
      "2026-12-31T06:00:00" to 0.0,
    )
    expected.forEach { (moment, strength) -> assertEquals(moment, strength, plan.strength(at(moment)), 1e-9) }
    assertEquals(1.0, plan.copy(fadeMinutes = 0).strength(at("2026-12-30T20:00:00")), 0.0)
  }

  /** Sunset in Sao Paulo around 18:56 and sunrise around 5:22 at the end of December. */
  @Test
  fun `the sun needs a place`() {
    val plan = on.copy(mode = NightPlan.SUN, fadeMinutes = 0)
    assertEquals(0.0, plan.strength(at("2026-12-30T23:00:00")), 0.0)
    val placed = plan.copy(latitude = -23.55, longitude = -46.63)
    val strengths = listOf("18:50", "19:02", "05:15", "05:30").map { placed.strength(at("2026-12-30T$it:00")) }
    assertEquals(listOf(0.0, 1.0, 1.0, 0.0), strengths)
  }

  @Test
  fun `the layer grows and the screen stays readable`() {
    assertEquals(0, on.color(0.0))
    val covers = (1..10).map { on.color(it / 10.0) ushr 24 }
    assertEquals(covers.sorted().distinct(), covers)
    assertTrue(on.copy(tone = 1.0, intensity = 1.0, dim = 1.0).color(1.0) ushr 24 <= 235)
  }

  @Test
  fun `pure red takes all the blue`() {
    val red = on.copy(tone = 1.0, intensity = 1.0, dim = 0.0).color(1.0)
    assertEquals(0, red and 0xFFFF)
    assertTrue(NightPlan.blueCut(red) > 0.98)
    assertEquals(0.0, NightPlan.blueCut(0), 0.0)
  }
}
