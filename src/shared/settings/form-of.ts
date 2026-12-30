import * as z from 'zod';

/** An object whose missing or broken fields fall back one by one, instead of losing the whole object. */
export function formOf<T extends Readonly<Record<string, z.ZodCatch>>>(shape: T) {
  const form = z.object(shape);

  return form.catch(() => form.parse({}));
}
