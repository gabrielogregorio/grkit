import { requireNativeModule } from 'expo';

export type Channel = 'left' | 'right' | 'both';
export type Orientation = 'portrait' | 'any' | 'landscape-locked';
export type SettingsPage = 'location' | 'wifi' | 'app' | 'accessibility';

/** The module in `modules/phone`. Answers with structure come as JSON text; read them through `phone.ts`. */
export interface NativePhone {
  readonly device: () => string;
  readonly battery: () => string;

  readonly sensorList: () => string;
  readonly sensorReload: () => void;
  readonly sensorStart: (index: number, periodMicros: number) => boolean;
  readonly sensorStop: (index: number) => void;
  readonly sensorDrain: () => string;
  readonly magneticModel: (latitude: number, longitude: number, altitude: number) => string;

  readonly gpsWanted: (wanted: boolean) => void;
  readonly gpsState: (withSatellites: boolean) => string;
  /** In meters per second. Zero means no limit. */
  readonly gpsLimit: (metersPerSecond: number) => void;
  readonly tripStart: () => boolean;
  readonly tripPause: (paused: boolean) => void;
  readonly tripStop: () => string;
  readonly tripList: () => string;
  readonly tripPoints: (id: string, maximum: number) => string;
  readonly tripDelete: (id: string) => boolean;
  readonly tripExport: (id: string, format: 'gpx' | 'csv') => Promise<boolean>;
  readonly findPlaces: (query: string) => Promise<string>;

  readonly vibrate: (milliseconds: number, amplitude: number) => void;
  readonly torch: (on: boolean) => boolean;
  readonly playTone: (
    startHz: number,
    endHz: number,
    milliseconds: number,
    channel: Channel,
    earpiece: boolean,
  ) => void;
  readonly stopTone: () => void;
  readonly micStart: () => string;
  readonly micRead: () => string;
  readonly micStop: () => void;
  readonly biometric: () => Promise<string>;
  readonly volumeKeys: (wanted: boolean) => void;
  readonly addListener: (
    name: 'volumeKey',
    listener: (event: { readonly up: boolean }) => void,
  ) => { readonly remove: () => void };

  readonly timerSet: (id: number, atMs: number, label: string) => boolean;
  readonly timerCancel: (id: number) => void;

  readonly tapState: () => string;
  readonly tapPlan: () => string;
  readonly tapConfigure: (plan: string) => Promise<void>;
  readonly tapShow: (visible: boolean) => Promise<void>;
  readonly nightState: () => string;
  readonly nightConfigure: (plan: string) => Promise<void>;
  readonly nightEnable: (enabled: boolean) => Promise<void>;
  readonly nightPreview: (active: boolean) => Promise<void>;

  readonly window: (orientation: Orientation, immersive: boolean) => Promise<void>;
  /** From 0 to 1, for this app alone. Below zero it goes back to the brightness of the phone. */
  readonly brightness: (level: number) => Promise<void>;

  readonly copy: (text: string) => Promise<void>;
  readonly saveText: (name: string, mimeType: string, text: string) => Promise<boolean>;
  readonly savePicture: (name: string, base64: string) => Promise<boolean>;
  /** Null when the person gave up, empty when the picture does not open. */
  readonly codesFromPicture: () => Promise<string | null>;
  readonly openSettings: (page: SettingsPage) => void;
}

export const nativePhone = requireNativeModule<NativePhone>('Phone');
