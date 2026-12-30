import { createRecordingPen } from '@test/recording-pen';
import type { Point } from '@/shared/math/types';
import { LIGHT } from '@/shared/theme/palette';
import { ChartHistory } from './chart-history';
import { drawChart } from './draw-chart';

const SIZE = { width: 100, height: 120 };
const STYLE = { colors: ['accent', 'ok'], seconds: 10 } as const;

function pathsOf(...options: Parameters<typeof drawChart> extends [unknown, unknown, ...infer Rest] ? Rest : never) {
  const paths: (readonly Point[])[] = [];
  const { pen, texts, colors } = createRecordingPen();
  drawChart({ ...pen, path: (points) => paths.push(points) }, SIZE, ...options);

  return { paths, texts, colors };
}

test('the newest reading is at the right edge and higher values are higher', () => {
  const points = [
    { time: 5, values: [0, 10] },
    { time: 10, values: [10, 0] },
  ];
  const [first = [], second = []] = pathsOf(points, STYLE, LIGHT).paths;
  expect(first.map(({ x }) => x)).toEqual([50, 100]);
  expect(first[1]?.y).toBeLessThan(first[0]?.y ?? 0);
  expect(second[1]?.y).toBeGreaterThan(second[0]?.y ?? 0);
});

test('a flat line keeps the smallest span, and the floor is respected', () => {
  const flat = [
    { time: 0, values: [50] },
    { time: 1, values: [50] },
  ];
  expect(pathsOf(flat, { ...STYLE, colors: ['ink'], minimumSpan: 20, digits: 0 }, LIGHT).texts).toEqual(['60', '40']);
  expect(pathsOf(flat, { ...STYLE, colors: ['ink'], minimumSpan: 200, digits: 0, floor: 0 }, LIGHT).texts).toEqual([
    '200',
    '0',
  ]);
});

test('waits for two readings and shows the mark only inside the scale', () => {
  expect(pathsOf([], STYLE, LIGHT).texts).toEqual(['Aguardando leitura']);
  const points = [
    { time: 0, values: [-5] },
    { time: 1, values: [5] },
  ];
  expect(pathsOf(points, { ...STYLE, mark: 3 }, LIGHT).colors).toEqual([LIGHT.line, LIGHT.ink]);
  expect(pathsOf(points, { ...STYLE, mark: 300 }, LIGHT).colors).toEqual([LIGHT.line]);
});

test('the history forgets what left the chart, and starts over when the clock goes back', () => {
  const history = new ChartHistory(10);
  Array.from({ length: 31 }, (_, time) => history.add(time, [time]));
  expect(history.view().map(({ time }) => time)[0]).toBe(20);
  history.add(1, [1]);
  expect(history.view()).toEqual([{ time: 1, values: [1] }]);
});
