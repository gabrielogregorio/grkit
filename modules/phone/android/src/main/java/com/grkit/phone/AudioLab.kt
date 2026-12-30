package com.grkit.phone

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import kotlin.concurrent.thread
import kotlin.math.PI
import kotlin.math.pow
import kotlin.math.sin

/** Raw microphone blocks and test tones routed to a chosen output. */
class AudioLab(context: Context) {
  private val manager = context.getSystemService(AudioManager::class.java)
  private val latest = ShortArray(BLOCK)
  private var blockNumber = 0L

  @Volatile
  private var record: AudioRecord? = null
  private var track: AudioTrack? = null

  /** Name of the source in use, or empty when the microphone is not available. */
  @SuppressLint("MissingPermission")
  @Synchronized
  fun startMicrophone(): String {
    stopMicrophone()
    val unprocessed = manager.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED) == "true"
    val source = if (unprocessed) MediaRecorder.AudioSource.UNPROCESSED else MediaRecorder.AudioSource.VOICE_RECOGNITION
    val minimum = AudioRecord.getMinBufferSize(SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
    val created = try {
      AudioRecord(source, SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(minimum, BLOCK * 4))
    } catch (_: IllegalArgumentException) {
      return ""
    } catch (_: SecurityException) {
      return ""
    }
    if (created.state != AudioRecord.STATE_INITIALIZED) {
      created.release()

      return ""
    }
    created.startRecording()
    record = created
    thread(name = "microphone") { readLoop(created) }

    return if (unprocessed) "unprocessed" else "voice"
  }

  private fun readLoop(source: AudioRecord) {
    val block = ShortArray(BLOCK)
    while (record === source) {
      val read = source.read(block, 0, BLOCK)
      if (read < 0) {
        break
      }
      if (read == BLOCK) {
        synchronized(latest) {
          block.copyInto(latest)
          blockNumber += 1
        }
      }
    }
    source.release()
  }

  /** Block number followed by the samples, so the page can skip a block it has already seen. */
  fun readMicrophone(): String {
    if (record == null) {
      return ""
    }
    val text = StringBuilder(BLOCK * 6)
    synchronized(latest) {
      text.append(blockNumber)
      latest.forEach { text.append(',').append(it.toInt()) }
    }

    return text.toString()
  }

  @Synchronized
  fun stopMicrophone() {
    val current = record ?: return
    record = null
    try {
      current.stop()
    } catch (_: IllegalStateException) {
      // Already stopped by the system; the reading thread releases it.
    }
  }

  /** The [channel] is `left`, `right` or `both`. */
  @Synchronized
  fun playTone(startHz: Double, endHz: Double, milliseconds: Int, channel: String, earpiece: Boolean) {
    stopTone()
    val samples = tone(startHz, endHz, SAMPLE_RATE * minOf(milliseconds, LONGEST_TONE_MS) / 1000, channel)
    if (samples.isEmpty()) {
      return
    }
    val usage = if (earpiece) AudioAttributes.USAGE_VOICE_COMMUNICATION else AudioAttributes.USAGE_MEDIA
    val created = AudioTrack.Builder()
      .setAudioAttributes(
        AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(),
      )
      .setAudioFormat(
        AudioFormat.Builder().setSampleRate(SAMPLE_RATE).setEncoding(AudioFormat.ENCODING_PCM_16BIT)
          .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO).build(),
      )
      .setTransferMode(AudioTrack.MODE_STATIC)
      .setBufferSizeInBytes(samples.size * 2)
      .build()
    created.write(samples, 0, samples.size)
    if (earpiece) {
      manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
        .firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE }
        ?.let(created::setPreferredDevice)
    }
    created.play()
    track = created
  }

  @Synchronized
  fun stopTone() {
    track?.release()
    track = null
  }

  private companion object {
    const val SAMPLE_RATE = 44100
    const val BLOCK = 2048
    const val AMPLITUDE = 0.5
    const val FADE_SAMPLES = 400.0
    const val LONGEST_TONE_MS = 15000

    fun tone(startHz: Double, endHz: Double, frames: Int, channel: String): ShortArray {
      val samples = ShortArray(frames * 2)
      var phase = 0.0
      for (frame in 0 until frames) {
        phase += 2 * PI * startHz * (endHz / startHz).pow(frame / frames.toDouble()) / SAMPLE_RATE
        val fade = minOf(1.0, minOf(frame, frames - frame) / FADE_SAMPLES)
        val value = (sin(phase) * AMPLITUDE * fade * Short.MAX_VALUE).toInt().toShort()
        samples[frame * 2] = if (channel == "right") 0 else value
        samples[frame * 2 + 1] = if (channel == "left") 0 else value
      }

      return samples
    }
  }
}
