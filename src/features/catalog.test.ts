import { featuresByGroup, findFeature } from './catalog';

const features = featuresByGroup().flatMap((group) => group.features);

test('every feature has its own id and can be found by it', () => {
  expect(new Set(features.map(({ id }) => id)).size).toBe(features.length);
  features.forEach((feature) => expect(findFeature(feature.id)).toBe(feature));
  expect(findFeature('unknown')).toBeUndefined();
});
