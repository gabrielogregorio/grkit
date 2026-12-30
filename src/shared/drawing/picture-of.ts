import { ImageFormat, Skia } from '@shopify/react-native-skia';
import type { Pen, Size } from './pen';
import { createSkiaPen } from './skia-pen';

/** Draws off the screen and returns a PNG in base64, or null when the phone cannot make it. */
export function pictureOf(size: Size, draw: (pen: Pen, size: Size) => void): string | null {
  const surface = Skia.Surface.Make(size.width, size.height);
  if (!surface) {
    return null;
  }
  draw(createSkiaPen(surface.getCanvas()), size);
  surface.flush();

  return surface.makeImageSnapshot().encodeToBase64(ImageFormat.PNG, 100);
}
