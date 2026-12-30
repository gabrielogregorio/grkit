import * as z from 'zod';
import { listOf } from './list-of';

test('one broken record does not take the others with it', () => {
  expect(listOf(z.object({ id: z.number() })).parse([{ id: 1 }, { id: 'x' }, null, { id: 2 }])).toEqual([
    { id: 1 },
    { id: 2 },
  ]);
});
