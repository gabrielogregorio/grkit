import { View } from 'react-native';

export const Canvas = View;
export const Picture = () => null;
export const Skia = { XYWHRect: () => ({}) };
export const createPicture = (draw: (canvas: object) => void) => draw({});
