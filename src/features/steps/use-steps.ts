import { useEffect, useState } from 'react';
import { askPermission } from '@/shared/phone/permission';
import { SENSOR, findSensor } from '@/shared/phone/sensor-stream';
import { useReadings } from '@/shared/phone/use-readings';
import { useSetting } from '@/shared/settings/use-setting';
import { useSampled } from '@/shared/ui/use-sampled';
import { sessionAt } from './session';
import { sessionSetting } from './settings';
import { Cadence } from './walk';

const TICK_MS = 300;

export function useSteps() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [session, setSession] = useSetting(sessionSetting);
  const [cadence] = useState(() => new Cadence());
  useEffect(() => {
    let open = true;
    void askPermission('steps').then((given) => open && setAllowed(given && findSensor(SENSOR.stepCounter) !== null));

    return () => {
      open = false;
    };
  }, []);
  useReadings(allowed ? SENSOR.stepCounter : null, 10, ([count = 0]) => {
    setTotal(count);
    const next = sessionAt(session, count, Date.now());
    if (next !== session) {
      setSession(next);
    }
  });
  useReadings(allowed ? SENSOR.stepDetector : null, 10, (_values, seconds) => cadence.step(seconds, performance.now()));
  const { pace, now } = useSampled(TICK_MS, () => ({ pace: cadence.read(performance.now()), now: Date.now() }));

  return {
    refused: allowed === false,
    total,
    steps: total === null || !session ? null : Math.max(0, total - session.start),
    elapsed: session ? now - session.at : 0,
    pace,
    restart: () => {
      cadence.clear();
      setSession({ start: total ?? 0, at: Date.now(), pending: total === null });
    },
  };
}
