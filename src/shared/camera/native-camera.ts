import { requireNativeView } from 'expo';
import type { NativeSyntheticEvent, ViewProps } from 'react-native';
import type { ScannedCode } from '@/shared/phone/answers';
import type { CameraId } from './name-cameras';

export interface CameraReady extends CameraId {
  readonly torch: boolean;
  readonly maxZoom: number;
  readonly cameras: readonly CameraId[];
}
/** A frame as a small grid: one character per cell, see `lightCells`. The time is in milliseconds. */
export interface LightFrame {
  readonly cells: string;
  readonly time: number;
}

type Listener<T> = (event: Pick<NativeSyntheticEvent<T>, 'nativeEvent'>) => void;

export interface NativeCameraProps extends ViewProps {
  /** Empty for the main camera. */
  readonly cameraId: string;
  readonly reads: 'codes' | 'light' | '';
  readonly zoom: number;
  readonly onReady: Listener<CameraReady>;
  readonly onFailed: Listener<{ readonly message: string }>;
  readonly onCode: Listener<ScannedCode>;
  readonly onLight: Listener<LightFrame>;
}

/** The view in `modules/phone`. */
export const NativeCamera = requireNativeView<NativeCameraProps>('Phone');
