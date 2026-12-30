import { axesOf } from '@/shared/math/axes';
import { SENSOR, findSensor } from '@/shared/phone/sensor-stream';
import { useReadings } from '@/shared/phone/use-readings';
import { Warning } from '@/shared/ui/warning';
import { ReceptionDisplay } from './reception-display';
import { useReception } from './use-reception';
import { VibrationReceiver } from './vibration-receiver';

const HERTZ = 400;

export function VibrationEar() {
  const { receiver, reception, view } = useReception((onMessage) => new VibrationReceiver(onMessage));
  // The gyroscope feels a phone motor far better than the accelerometer.
  const feeler = findSensor(SENSOR.gyroscope) ?? findSensor(SENSOR.accelerometer);
  const available = useReadings(feeler, HERTZ, (values, seconds) => {
    const level = receiver.reading(axesOf(values), seconds);
    if (level) {
      reception.add(level.value, level.time);
    }
  });

  return available ? (
    <ReceptionDisplay
      view={view}
      waiting="Encoste no celular que vibra, ou deixe os dois na mesma mesa."
      signal="pela vibração"
    />
  ) : (
    <Warning>Este aparelho não tem sensor para sentir vibração.</Warning>
  );
}
