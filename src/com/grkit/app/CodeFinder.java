package com.grkit.app;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.DecodeHintType;
import com.google.zxing.LuminanceSource;
import com.google.zxing.MultiFormatReader;
import com.google.zxing.NotFoundException;
import com.google.zxing.RGBLuminanceSource;
import com.google.zxing.Result;
import com.google.zxing.common.GlobalHistogramBinarizer;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.multi.GenericMultipleBarcodeReader;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.Map;

/** Finds 1D and 2D codes in a picture. No Android classes, so it is tested on the JVM. */
class CodeFinder {
    private final Map<DecodeHintType, Object> hints = new EnumMap<>(DecodeHintType.class);
    private final MultiFormatReader reader = new MultiFormatReader();

    CodeFinder() {
        hints.put(DecodeHintType.TRY_HARDER, true);
        hints.put(DecodeHintType.ALSO_INVERTED, true);
        hints.put(DecodeHintType.POSSIBLE_FORMATS, EnumSet.allOf(BarcodeFormat.class));
        reader.setHints(hints);
    }

    /** Text to format name. With "several" it looks for every code in the picture, which is slower. */
    Map<String, String> find(int[] pixels, int width, int height, boolean several) {
        Map<String, String> found = new LinkedHashMap<>();
        search(new RGBLuminanceSource(width, height, pixels), several, found);
        if (found.isEmpty()) {
            search(new RGBLuminanceSource(height, width, quarterTurn(pixels, width, height)), several, found);
        }

        return found;
    }

    private void search(LuminanceSource source, boolean several, Map<String, String> found) {
        BinaryBitmap local = new BinaryBitmap(new HybridBinarizer(source));
        if (several) {
            try {
                for (Result result : new GenericMultipleBarcodeReader(reader).decodeMultiple(local, hints)) {
                    found.put(result.getText(), result.getBarcodeFormat().name());
                }

                return;
            } catch (NotFoundException e) {
                // falls through to the single search with the other threshold
            }
        }
        for (BinaryBitmap bitmap : new BinaryBitmap[] {local, new BinaryBitmap(new GlobalHistogramBinarizer(source))}) {
            try {
                Result result = reader.decodeWithState(bitmap);
                found.put(result.getText(), result.getBarcodeFormat().name());

                return;
            } catch (NotFoundException e) {
                // try the next threshold
            } finally {
                reader.reset();
            }
        }
    }

    private static int[] quarterTurn(int[] pixels, int width, int height) {
        int[] turned = new int[pixels.length];
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                turned[x * height + height - 1 - y] = pixels[y * width + x];
            }
        }

        return turned;
    }
}
