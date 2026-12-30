import { useEffect, useEffectEvent } from 'react';
import { AppState } from 'react-native';

/** Tells when the app leaves the front and when it comes back. */
export function useAppActive(onChange: (active: boolean) => void): void {
  const change = useEffectEvent(onChange);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => change(state === 'active'));

    return () => subscription.remove();
  }, []);
}
