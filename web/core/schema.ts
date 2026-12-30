import * as z from 'zod';

// The page forbids eval, which Zod uses to compile its parsers.
z.config({ jitless: true });

/** An object whose missing or broken fields fall back one by one, instead of losing the whole object. */
export function formOf<T extends z.ZodRawShape>(shape: T): z.ZodType<z.output<z.ZodObject<T>>> {
  return z.preprocess((value) => (typeof value === 'object' && value !== null ? value : {}), z.object(shape));
}

/** A list that drops the entries it cannot read and keeps the others. */
export function listOf<T>(item: z.ZodType<T>): z.ZodType<T[]> {
  return z
    .array(z.unknown())
    .catch([])
    .transform((entries) =>
      entries.flatMap((entry) => {
        const result = item.safeParse(entry);

        return result.success ? [result.data] : [];
      }),
    );
}
