import { useState } from 'react';
import { axesOf } from '@/shared/math/axes';
import { SENSOR } from '@/shared/phone/sensor-stream';
import { useReadings } from '@/shared/phone/use-readings';
import { Screen } from '@/shared/ui/screen';
import { Segmented } from '@/shared/ui/segmented';
import { useSampled } from '@/shared/ui/use-sampled';
import { Warning } from '@/shared/ui/warning';
import { AxesView } from './axes-view';
import { ForceView } from './force-view';
import { MotionLog } from './motion-log';
import { ShakeView } from './shake-view';

const MODES = [
  ['axes', 'Gráfico'],
  ['force', 'Força G'],
  ['shake', 'Vibração'],
] as const;
const FRAME_MS = 40;

export function MotionScreen() {
  const [log] = useState(() => new MotionLog());
  const [mode, setMode] = useState<(typeof MODES)[number][0]>('axes');
  const available = useReadings(SENSOR.accelerometer, 200, (values, seconds) => log.read(axesOf(values), seconds));
  useReadings(SENSOR.linear, 60, (values, seconds) => log.readForce(axesOf(values), seconds));
  const view = useSampled(FRAME_MS, () => log.view());

  return (
    <Screen keepAwake>
      {!available && <Warning>Este aparelho não tem acelerômetro.</Warning>}
      <Segmented options={MODES} value={mode} onChange={setMode} />
      {mode === 'axes' && <AxesView view={view} log={log} />}
      {mode === 'force' && <ForceView view={view} log={log} />}
      {mode === 'shake' && <ShakeView vibration={view.vibration} />}
    </Screen>
  );
}
