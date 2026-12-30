import { useEffect, useEffectEvent, useState } from 'react';
import type { GpsState } from '@/shared/phone/answers';
import { nativePhone } from '@/shared/phone/native-phone';
import { askPermission, hasPermission } from '@/shared/phone/permission';
import { phone } from '@/shared/phone/phone';
import { useSampled } from '@/shared/ui/use-sampled';
import { fresh } from './fresh';

const POLL_MS = 500;
/** One screen may open over another that also wants the GPS. */
let watchers = 0;

function watch(): () => void {
  watchers += 1;
  nativePhone.gpsWanted(true);

  return () => {
    watchers -= 1;
    if (watchers === 0) {
      nativePhone.gpsWanted(false);
    }
  };
}

export interface Gps {
  readonly state: GpsState;
  /** How long the current search has been running. */
  readonly searching: number;
  /** Asks for the permission if needed and turns the GPS on. */
  readonly ask: () => Promise<boolean>;
}

export function useGps({ satellites = false, askOnOpen = false } = {}): Gps {
  const [search] = useState(() => {
    let since = Date.now();

    return (state: GpsState): number => {
      if (!state.permission || !state.enabled || fresh(state.fix)) {
        since = Date.now();
      }

      return Math.floor((Date.now() - since) / 1000);
    };
  });
  const [allowed, setAllowed] = useState(false);
  const enter = useEffectEvent(() => (askOnOpen ? askPermission('location') : hasPermission('location')));
  useEffect(() => {
    let open = true;
    void enter().then((given) => open && setAllowed(given));

    return () => {
      open = false;
    };
  }, []);
  useEffect(() => (allowed ? watch() : undefined), [allowed]);
  const sample = useSampled(POLL_MS, () => {
    const state = phone.gps(satellites);

    return { state, searching: search(state) };
  });

  return {
    ...sample,
    ask: async () => {
      const given = await askPermission('location');
      setAllowed(given);

      return given;
    },
  };
}
