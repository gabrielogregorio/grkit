import { crossedCells, gridOf } from './touch-grid';

const grid = gridOf({ width: 400, height: 800 });

test('covers the whole screen with cells of about the size of a finger', () => {
  expect(grid).toEqual({ columns: 10, rows: 20, width: 40, height: 40 });
  expect(gridOf({ width: 5, height: 5 })).toMatchObject({ columns: 1, rows: 1 });
});

test('a fast swipe paints what is between two readings', () => {
  expect(new Set(crossedCells(grid, { x: 10, y: 10 }, { x: 90, y: 10 }))).toEqual(new Set([0, 1, 2]));
});

test('a jump over a stretch that does not answer leaves it dark', () => {
  expect(new Set(crossedCells(grid, { x: 10, y: 10 }, { x: 390, y: 10 }))).toEqual(new Set([9]));
});

test('the first touch paints one cell, and outside the screen none', () => {
  expect(new Set(crossedCells(grid, undefined, { x: 50, y: 50 }))).toEqual(new Set([11]));
  expect(crossedCells(grid, undefined, { x: -5, y: 50 })).toEqual([]);
});
