package com.grkit.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.AudioTrack;
import android.media.MediaRecorder;

/** Raw microphone blocks and test tones routed to a chosen output. */
class AudioLab {
    static final int SAMPLE_RATE = 44100;
    private static final int BLOCK = 2048;
    private static final double AMPLITUDE = 0.5;
    private static final int FADE_SAMPLES = 400;
    private final AudioManager manager;
    private volatile AudioRecord record;
    private volatile boolean unprocessed;
    private final short[] latest = new short[BLOCK];
    private long blockNumber;
    private AudioTrack track;

    AudioLab(Context context) {
        manager = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
    }

    @SuppressLint("MissingPermission")
    synchronized String startMicrophone() {
        stopMicrophone();
        unprocessed = "true".equals(manager.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED));
        int source = unprocessed ? MediaRecorder.AudioSource.UNPROCESSED : MediaRecorder.AudioSource.VOICE_RECOGNITION;
        int minimum = AudioRecord.getMinBufferSize(SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        AudioRecord created;
        try {
            created = new AudioRecord(source, SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(minimum, BLOCK * 4));
        } catch (IllegalArgumentException | SecurityException e) {
            return "";
        }
        if (created.getState() != AudioRecord.STATE_INITIALIZED) {
            created.release();

            return "";
        }
        created.startRecording();
        record = created;
        new Thread(() -> readLoop(created), "microphone").start();

        return unprocessed ? "unprocessed" : "voice";
    }

    private void readLoop(AudioRecord source) {
        short[] block = new short[BLOCK];
        while (record == source) {
            int read = source.read(block, 0, BLOCK);
            if (read < 0) {
                break;
            }
            if (read == BLOCK) {
                synchronized (latest) {
                    System.arraycopy(block, 0, latest, 0, BLOCK);
                    blockNumber += 1;
                }
            }
        }
        source.release();
    }

    /** Block number followed by the samples, so the page can skip a block it has already seen. */
    String readMicrophone() {
        if (record == null) {
            return "";
        }
        StringBuilder text = new StringBuilder(BLOCK * 6);
        synchronized (latest) {
            text.append(blockNumber);
            for (short sample : latest) {
                text.append(',').append(sample);
            }
        }

        return text.toString();
    }

    synchronized void stopMicrophone() {
        AudioRecord current = record;
        record = null;
        if (current != null) {
            try {
                current.stop();
            } catch (IllegalStateException ignored) {
                // Already stopped by the system; the reading thread releases it.
            }
        }
    }

    synchronized void playTone(double startHz, double endHz, int milliseconds, String channel, boolean earpiece) {
        stopTone();
        int frames = SAMPLE_RATE * milliseconds / 1000;
        short[] samples = new short[frames * 2];
        double phase = 0;
        for (int i = 0; i < frames; i++) {
            double progress = i / (double) frames;
            phase += 2 * Math.PI * startHz * Math.pow(endHz / startHz, progress) / SAMPLE_RATE;
            double fade = Math.min(1, Math.min(i, frames - i) / (double) FADE_SAMPLES);
            short value = (short) (Math.sin(phase) * AMPLITUDE * fade * Short.MAX_VALUE);
            samples[i * 2] = "right".equals(channel) ? 0 : value;
            samples[i * 2 + 1] = "left".equals(channel) ? 0 : value;
        }
        int usage = earpiece ? AudioAttributes.USAGE_VOICE_COMMUNICATION : AudioAttributes.USAGE_MEDIA;
        track = new AudioTrack.Builder()
            .setAudioAttributes(new AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            .setAudioFormat(new AudioFormat.Builder().setSampleRate(SAMPLE_RATE).setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO).build())
            .setTransferMode(AudioTrack.MODE_STATIC)
            .setBufferSizeInBytes(samples.length * 2)
            .build();
        track.write(samples, 0, samples.length);
        if (earpiece) {
            for (AudioDeviceInfo device : manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                if (device.getType() == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE) {
                    track.setPreferredDevice(device);
                }
            }
        }
        track.play();
    }

    synchronized void stopTone() {
        if (track != null) {
            track.release();
            track = null;
        }
    }
}
