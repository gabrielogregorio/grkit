import Storage from 'expo-sqlite/kv-store';
import { pack, unpack } from './samples-text';
import { quakesSetting, type Quake } from './settings';
import type { Shake } from './shake';

const KEPT = 60;
const keyOf = (id: number): string => `grkit.quake.${id}`;

/** The list of tremors is a setting; the samples of each one, which are long, have their own key. */
export const quakeStore = {
  keep: (quake: Quake, samples: readonly Shake[]): void => {
    const all = [quake, ...quakesSetting.read()];
    all.slice(KEPT).forEach(({ id }) => Storage.removeItemSync(keyOf(id)));
    Storage.setItemSync(keyOf(quake.id), pack(samples));
    quakesSetting.write(all.slice(0, KEPT));
  },
  samples: (id: number): Shake[] => unpack(Storage.getItemSync(keyOf(id)) ?? ''),
  remove: (id: number): void => {
    Storage.removeItemSync(keyOf(id));
    quakesSetting.write(quakesSetting.read().filter((quake) => quake.id !== id));
  },
  clear: (): void => {
    quakesSetting.read().forEach(({ id }) => Storage.removeItemSync(keyOf(id)));
    quakesSetting.write([]);
  },
};
