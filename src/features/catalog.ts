// A new tool is a folder in this directory and a line in this list.
import { compassFeature } from './compass';
import { converterFeature } from './converter';
import { countersFeature } from './counters';
import type { Feature, Group } from './feature';
import { levelFeature } from './level';
import { stopwatchFeature } from './stopwatch';

const FEATURES: readonly Feature[] = [
  compassFeature,
  levelFeature,
  stopwatchFeature,
  countersFeature,
  converterFeature,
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
