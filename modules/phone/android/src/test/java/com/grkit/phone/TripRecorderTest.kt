package com.grkit.phone

import org.junit.Assert.assertEquals
import org.junit.Test
import java.util.Random
import kotlin.math.abs

private const val METERS_PER_DEGREE = 111194.93

private fun fix(ms: Long, meters: Double = 0.0, altitude: Double = 400.0, speed: Double = 10.0, accuracy: Double = 5.0) =
  TripFix(ms, -20 + meters / METERS_PER_DEGREE, -50.0, altitude, speed, accuracy)

private fun trip() = TripRecorder().apply { resume(0) }

class TripRecorderTest {
  @Test
  fun `steady travel adds up`() {
    val trip = trip()
    (0..100).forEach { trip.add(fix(it * 1000L, it * 20.0, speed = 20.0)) }
    assertEquals(2000.0, trip.distanceMeters, 0.01)
    assertEquals(20.0, trip.movingAverage(), 0.01)
  }

  @Test
  fun `a parked phone does not travel`() {
    val trip = trip()
    val random = Random(3)
    repeat(600) {
      trip.add(
        fix(it * 1000L, random.nextGaussian() * 5, 400 + random.nextGaussian() * 4, abs(random.nextGaussian()) * 0.15, 6.0),
      )
    }
    assertEquals(0.0, trip.distanceMeters, 2.0)
    assertEquals(0.0, trip.ascentMeters, 0.01)
  }

  @Test
  fun `an impossible speed is ignored`() {
    val trip = trip()
    listOf(10.0, 90.0, 10.0).forEachIndexed { index, speed -> trip.add(fix(index * 1000L, speed = speed)) }
    assertEquals(10.0, trip.maxSpeed, 0.0)
  }

  @Test
  fun `a tunnel counts by position`() {
    val trip = trip()
    trip.add(fix(0, speed = 20.0))
    trip.add(fix(60000, 1200.0, speed = 20.0))
    assertEquals(1200.0, trip.distanceMeters, 1.0)
  }

  @Test
  fun `nothing counts while paused`() {
    val trip = trip()
    trip.add(fix(0))
    trip.add(fix(1000))
    trip.pause(1000)
    trip.add(fix(2000))
    trip.resume(60000)
    trip.add(fix(60000, METERS_PER_DEGREE))
    assertEquals(10.0, trip.distanceMeters, 0.001)
    assertEquals(2000, trip.elapsedMs(61000))
  }

  @Test
  fun `a sprint is timed between the fixes`() {
    val sprint = SprintTimer(100 / 3.6)
    (0..15).forEach { sprint.add(it * 1000L, if (it < 3) 0.0 else (it - 2) * 3.0) }
    assertEquals((100 / 3.6 - 0.5) / 3, sprint.lastSeconds, 0.01)
  }
}
