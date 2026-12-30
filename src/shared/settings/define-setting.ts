import Storage from 'expo-sqlite/kv-store';
import type * as z from 'zod';

const PREFIX = 'grkit.';

export interface Setting<T> {
  readonly read: () => T;
  readonly write: (value: T) => void;
  readonly reset: () => void;
  readonly subscribe: (listener: () => void) => () => void;
}

function parseStored(text: string | null): unknown {
  try {
    return text === null ? undefined : JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** A value kept on the phone. The schema needs a `catch`: an old or broken value becomes the default. */
export function defineSetting<S extends z.ZodCatch>(key: string, schema: S): Setting<z.output<S>> {
  const name = PREFIX + key;
  const listeners = new Set<() => void>();
  let current: { readonly value: z.output<S> } | null = null;
  const change = (value: z.output<S>): void => {
    current = { value };
    listeners.forEach((listener) => listener());
  };

  return {
    read: () => {
      current ??= { value: schema.parse(parseStored(Storage.getItemSync(name))) };

      return current.value;
    },
    write: (value) => {
      Storage.setItemSync(name, JSON.stringify(value));
      change(value);
    },
    reset: () => {
      Storage.removeItemSync(name);
      change(schema.parse(undefined));
    },
    subscribe: (listener) => {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
  };
}
