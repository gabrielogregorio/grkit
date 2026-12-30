import type * as z from 'zod';
import {
  Battery,
  Device,
  FoundPlaces,
  GpsState,
  MagneticModel,
  NightState,
  ScannedCodes,
  Sensors,
  StoredTapPlan,
  TapState,
  Trips,
} from './answers';
import { nativePhone } from './native-phone';

function read<S extends z.ZodType>(schema: S, text: string): z.output<S> {
  return schema.parse(JSON.parse(text));
}

/** The native answers that carry structure, already checked. */
export const phone = {
  device: () => read(Device, nativePhone.device()),
  battery: () => read(Battery, nativePhone.battery()),
  sensors: () => read(Sensors, nativePhone.sensorList()),
  gps: (withSatellites = false) => read(GpsState, nativePhone.gpsState(withSatellites)),
  trips: () => read(Trips, nativePhone.tripList()),
  tapState: () => read(TapState, nativePhone.tapState()),
  tapPlan: () => read(StoredTapPlan, nativePhone.tapPlan()),
  nightState: () => read(NightState, nativePhone.nightState()),
  magneticModel: (latitude: number, longitude: number, altitude: number) =>
    read(MagneticModel, nativePhone.magneticModel(latitude, longitude, altitude)),
  findPlaces: async (query: string) => read(FoundPlaces, await nativePhone.findPlaces(query)),
  /** Null when the person gave up. */
  codesFromPicture: async () => {
    const text = await nativePhone.codesFromPicture();
    if (text === '') {
      return 'unreadable';
    }

    return text === null ? null : read(ScannedCodes, text);
  },
};
