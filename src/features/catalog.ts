// A new tool is a folder in this directory and a line in this list.
import { checkupFeature } from './checkup';
import { compassFeature } from './compass';
import { converterFeature } from './converter';
import { countersFeature } from './counters';
import { deviceFeature } from './device';
import type { Feature, Group } from './feature';
import { levelFeature } from './level';
import { lightFeature } from './light';
import { mapFeature } from './map';
import { metalFeature } from './metal';
import { morseFeature } from './morse';
import { motionFeature } from './motion';
import { nightFeature } from './night';
import { rulerFeature } from './ruler';
import { scannerFeature } from './scanner';
import { screensFeature } from './screens';
import { seismoFeature } from './seismo';
import { sensorsFeature } from './sensors';
import { soundFeature } from './sound';
import { speedFeature } from './speed';
import { stepsFeature } from './steps';
import { stopwatchFeature } from './stopwatch';
import { tapsFeature } from './taps';
import { timerFeature } from './timer';
import { torchFeature } from './torch';
import { windshieldFeature } from './windshield';

const FEATURES: readonly Feature[] = [
  compassFeature,
  levelFeature,
  rulerFeature,
  mapFeature,
  lightFeature,
  metalFeature,
  soundFeature,
  speedFeature,
  windshieldFeature,
  motionFeature,
  seismoFeature,
  stepsFeature,
  scannerFeature,
  tapsFeature,
  stopwatchFeature,
  timerFeature,
  countersFeature,
  nightFeature,
  torchFeature,
  morseFeature,
  converterFeature,
  checkupFeature,
  screensFeature,
  sensorsFeature,
  deviceFeature,
];
const GROUPS: readonly Group[] = ['Medir', 'Movimento', 'Dia a dia', 'Testar o celular'];

export function findFeature(id: string): Feature | undefined {
  return FEATURES.find((feature) => feature.id === id);
}

export function featuresByGroup(): { readonly group: Group; readonly features: readonly Feature[] }[] {
  return GROUPS.map((group) => ({ group, features: FEATURES.filter((feature) => feature.group === group) })).filter(
    ({ features }) => features.length > 0,
  );
}
