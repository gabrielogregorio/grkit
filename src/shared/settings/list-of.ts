import * as z from 'zod';

/** A saved list drops only the broken records, not the whole list. */
export function listOf<S extends z.ZodType>(item: S) {
  return z.array(z.unknown()).transform((records) =>
    records.flatMap((record) => {
      const parsed = item.safeParse(record);

      return parsed.success ? [parsed.data] : [];
    }),
  );
}
