import { useSyncExternalStore } from 'react';
import type { Setting } from './define-setting';

export function useSetting<T>(setting: Setting<T>): readonly [value: T, write: (value: T) => void] {
  return [useSyncExternalStore(setting.subscribe, setting.read), setting.write];
}
