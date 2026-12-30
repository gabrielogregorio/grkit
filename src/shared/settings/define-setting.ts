import Storage from 'expo-sqlite/kv-store';
import type * as z from 'zod';

const PREFIX = 'grkit.';

export interface Setting<T> {
  readonly read: () => T;
  readonly write: (value: T) => void;
  readonly reset: () => void;
  readonly subscribe: (listener: () => void) => () => void;
}

/** What the restore screen may erase together: choices, factory corrections, or what the person recorded. */
export type SettingKind = 'option' | 'calibration' | 'record';
const defined: { readonly kind: SettingKind; readonly setting: Pick<Setting<unknown>, 'reset'> }[] = [];

export function resetSettings(kinds: readonly SettingKind[]): void {
  defined.filter(({ kind }) => kinds.includes(kind)).forEach(({ setting }) => setting.reset());
}

function parseStored(text: string | null): unknown {
  try {
    return text === null ? undefined : JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** A value kept on the phone. The schema needs a `catch`: an old or broken value becomes the default. */
export function defineSetting<S extends z.ZodCatch>(
  key: string,
  schema: S,
  kind: SettingKind = 'option',
): Setting<z.output<S>> {
  const name = PREFIX + key;
  const listeners = new Set<() => void>();
  let current: { readonly value: z.output<S> } | null = null;
  const change = (value: z.output<S>): void => {
    current = { value };
    listeners.forEach((listener) => listener());
  };

  const setting: Setting<z.output<S>> = {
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
  defined.push({ kind, setting });

  return setting;
}
