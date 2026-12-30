import { lapsOf } from './laps';
import { lapsCsv } from './laps-csv';
import { STOPPED, elapsedOf, lapOrReset, startLabel, toggle } from './stopwatch';

test('counts only while running, and goes on from where it stopped', () => {
  const running = toggle(STOPPED, 1000);
  expect(elapsedOf(running, 4000)).toBe(3000);
  const stopped = toggle(running, 4000);
  expect(elapsedOf(stopped, 99_000)).toBe(3000);
  expect(elapsedOf(toggle(stopped, 100_000), 101_000)).toBe(4000);
  expect([STOPPED, running, stopped].map(startLabel)).toEqual(['Iniciar', 'Parar', 'Continuar']);
});

test('a clock set back does not make the time negative', () => {
  expect(elapsedOf(toggle(STOPPED, 5000), 1000)).toBe(0);
});

test('the second button marks laps while running and resets while stopped', () => {
  const running = lapOrReset(toggle(STOPPED, 0), 1500);
  expect(running.laps).toEqual([1500]);
  expect(lapOrReset(toggle(running, 2000), 3000)).toEqual(STOPPED);
});

test('laps have their own duration, and the best and the worst are marked', () => {
  const laps = lapsOf([1000, 3000, 4500]);
  expect(laps.map(({ duration }) => duration)).toEqual([1000, 2000, 1500]);
  expect(laps.map(({ rank }) => rank)).toEqual(['best', 'worst', null]);
  expect(lapsOf([1000])[0]?.rank).toBeNull();
  expect(lapsCsv(laps)).toBe('volta,tempo_s,acumulado_s\n1,1.00,1.00\n2,2.00,3.00\n3,1.50,4.50');
});
