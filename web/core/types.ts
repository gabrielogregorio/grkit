/** Values of a reading, as many as the sensor has. */
export type Vector = readonly number[];
export type Axis = 0 | 1 | 2;
export type Axes = readonly [x: number, y: number, z: number];
export type Close = () => void;
export interface Point {
  readonly x: number;
  readonly y: number;
}
export interface Coordinates {
  readonly latitude: number;
  readonly longitude: number;
}
export interface Offsets extends Point {
  readonly edge: number;
}
export type Orientation = 'portrait' | 'any' | 'landscape-locked';

/** The methods of Bridge.java. Answers with structure come as JSON text. */
export interface Bridge {
  info(): string;
  sensorStart(index: number, periodMicros: number): boolean;
  sensorStop(index: number): void;
  sensorReload(): void;
  sensorDrain(): string;
  magneticModel(latitude: number, longitude: number, altitude: number): string;
  gpsWanted(wanted: boolean): void;
  gpsState(withSatellites: boolean): string;
  gpsLimit(metersPerSecond: number): void;
  tripStart(): boolean;
  tripPause(paused: boolean): void;
  tripStop(): string;
  tripList(): string;
  tripPoints(id: string, maximum: number): string;
  tripDelete(id: string): boolean;
  tripExport(id: string, format: 'gpx' | 'csv'): boolean;
  openLocationSettings(): void;
  openAppSettings(): void;
  findPlaces(query: string): void;
  hasPermission(name: string): boolean;
  requestPermission(name: string): void;
  vibrate(milliseconds: number, amplitude: number): void;
  torch(on: boolean): boolean;
  playTone(
    startHz: number,
    endHz: number,
    milliseconds: number,
    channel: 'left' | 'right' | 'both',
    earpiece: boolean,
  ): void;
  stopTone(): void;
  micStart(): string;
  micRead(): string;
  micStop(): void;
  battery(): string;
  biometric(): void;
  timerSet(id: number, atMs: number, label: string): boolean;
  timerCancel(id: number): void;
  scan(picture: string, several: boolean): void;
  copy(text: string): void;
  shareText(text: string): void;
  openLink(link: string): boolean;
  openWifiSettings(): void;
  tapState(): string;
  tapPlan(): string;
  tapConfigure(plan: string): void;
  tapShow(visible: boolean): void;
  openAccessibilitySettings(): void;
  nightState(): string;
  nightConfigure(plan: string): void;
  nightEnable(enabled: boolean): void;
  nightPreview(active: boolean): void;
  window(orientation: Orientation, immersive: boolean, keepOn: boolean, dark: boolean): void;
  brightness(level: number): void;
  captureKeys(capture: boolean): void;
  export(name: string, mimeType: string, text: string): boolean;
  exportImage(name: string, picture: string): boolean;
}

declare global {
  interface Window {
    GRNative?: Bridge;
    __event(name: string, payload: string): void;
    __back(): boolean;
    __open(id: string | null): void;
    /** Set by scripts/shots.ts to pose the simulator. */
    __pose?: Vector;
    __gps?: Record<string, unknown>;
    __codes?: { text: string; format: string }[];
    __night?: boolean;
    __tapsEnabled?: boolean;
  }
  // Android WebView offers the lamp of the open camera; the DOM library does not list it.
  interface MediaTrackConstraintSet {
    torch?: boolean;
    exposureMode?: string;
    exposureTime?: number;
    focusMode?: string;
    zoom?: number;
  }
  interface MediaTrackCapabilities {
    torch?: boolean;
    exposureMode?: string[];
    exposureTime?: { min: number; max: number };
    focusMode?: string[];
    zoom?: { min: number; max: number };
  }
}
