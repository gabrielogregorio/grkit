import { View } from 'react-native';

export const Canvas = View;
export const Picture = () => null;
export const ImageFormat = { PNG: 'png' };
const surface = {
  getCanvas: () => ({}),
  flush: () => undefined,
  makeImageSnapshot: () => ({ encodeToBase64: (format: string) => format }),
};
export const Skia = { XYWHRect: () => ({}), Surface: { Make: () => surface } };
export const createPicture = (draw: (canvas: object) => void) => draw({});
