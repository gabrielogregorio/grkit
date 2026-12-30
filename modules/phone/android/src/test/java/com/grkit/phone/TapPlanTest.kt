package com.grkit.phone

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Random

class TapPlanTest {
  private val random = Random(1)

  @Test
  fun `the interval counts from start to start`() {
    val plan = TapPlan(interval = 100)
    assertEquals(60, plan.waitAfter(1, 1, 40, random))
    assertEquals(1, plan.waitAfter(1, 1, 400, random))
  }

  @Test
  fun `stops by count, by laps and by time`() {
    assertFalse(TapPlan().finished(1_000_000_000, 1, 1_000_000_000))
    val three = TapPlan(maxCycles = 3)
    assertEquals(listOf(false, true), listOf(2L, 3L).map { three.finished(it, 1, 0) })
    val laps = TapPlan(mode = TapPlan.SEQUENCE, maxCycles = 3)
    assertEquals(listOf(false, true), listOf(5L, 6L).map { laps.finished(it, 2, 0) })
    val time = TapPlan(maxMillis = 5000)
    assertEquals(listOf(false, true), listOf(4999L, 5000L).map { time.finished(9, 2, it) })
  }

  @Test
  fun `a sequence rests only between laps`() {
    val plan = TapPlan(mode = TapPlan.SEQUENCE, interval = 100, cyclePause = 500)
    assertEquals(listOf(100L, 600L), listOf(1L, 2L).map { plan.waitAfter(it, 2, 0, random) })
  }

  @Test
  fun `the variation stays inside its range`() {
    val waits = TapPlan(interval = 100, jitter = 50).let { plan -> List(2000) { plan.waitAfter(1, 1, 0, random) } }
    assertTrue(waits.min() in 50..59 && waits.max() in 141..150)
  }

  @Test
  fun `the buttons walk through round values`() {
    val up = mapOf(20L to 30L, 30L to 40L, 100L to 150L, 1234L to 1500L, 60_000L to 120_000L)
    val down = mapOf(20L to 20L, 100L to 90L, 1234L to 1000L, 60_000L to 55_000L)
    up.forEach { (from, to) -> assertEquals(to, TapPlan.nextMillis(from, true, 20, 10)) }
    down.forEach { (from, to) -> assertEquals(to, TapPlan.nextMillis(from, false, 20, 10)) }
    assertEquals(500, TapPlan.nextMillis(0, true, 0, 500))
    assertEquals(2500, TapPlan.nextMillis(3000, false, 0, 500))
    assertEquals(listOf(1L, 150L, 90L), listOf(TapPlan.nextCount(1, false), TapPlan.nextCount(100, true), TapPlan.nextCount(100, false)))
  }

  @Test
  fun `times are readable`() {
    assertEquals(listOf("0", "250 ms", "1,5 s", "1 min 30 s"), listOf(0L, 250L, 1500L, 90_000L).map(TapPlan::describe))
  }

  @Test
  fun `each mode has its number of points`() {
    assertEquals(1, TapPlan(mode = TapPlan.SINGLE).maximumPoints)
    assertEquals(2, TapPlan(mode = TapPlan.SWIPE).minimumPoints)
  }
}
