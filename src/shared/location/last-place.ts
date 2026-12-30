import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';

const Place = z.object({
  latitude: z.number(),
  longitude: z.number(),
  altitude: z.number().catch(0),
  accuracy: z.number().nullable().catch(null),
  source: z.enum(['gps', 'network', 'map']).catch('map'),
});
export type Place = z.infer<typeof Place>;

/** Where the person is, used by the compass and by the night light. */
export const lastPlaceSetting = defineSetting('lastPlace', Place.nullable().catch(null), 'record');

const SOURCES: Readonly<Record<Place['source'], string>> = {
  gps: 'pelo GPS',
  network: 'aproximada, por Wi-Fi e antenas',
  map: 'escolhida no mapa',
};

export const placeSource = ({ source }: Place): string => SOURCES[source];
