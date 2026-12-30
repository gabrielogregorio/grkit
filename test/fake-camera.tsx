import { View } from 'react-native';

/** Stands in for the camera view: tests send its events with `fireEvent`. */
export const NativeCamera = View;
/** What a phone with two back cameras and a front one answers. */
export const CAMERA_READY = {
  nativeEvent: {
    id: '0',
    front: false,
    torch: true,
    maxZoom: 10,
    cameras: [
      { id: '1', front: true },
      { id: '3', front: true },
      { id: '2', front: false },
      { id: '0', front: false },
    ],
  },
};
