import { useEffect, useState } from 'react';
import type { Sensor } from '@/shared/phone/answers';
import { askPermission } from '@/shared/phone/permission';
import { allSensors } from '@/shared/phone/sensor-stream';
import { Note } from '@/shared/ui/note';
import { Screen } from '@/shared/ui/screen';
import { SensorRow } from './sensor-row';
import { SensorSheet } from './sensor-sheet';

export function SensorsScreen() {
  const [sensors, setSensors] = useState<readonly Sensor[]>([]);
  const [open, setOpen] = useState<Sensor | null>(null);
  useEffect(() => {
    let mounted = true;
    // The step sensors only join the list after the permission.
    void askPermission('steps').then(() => {
      if (mounted) {
        setSensors(allSensors());
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <Screen keepAwake>
      {sensors.length > 0 && (
        <Note>
          {`${sensors.length} sensores liberados para apps neste aparelho. Toque em um para ver gráfico, ruído e gravação.`}
        </Note>
      )}
      {sensors.map((sensor) => (
        <SensorRow key={sensor.index} sensor={sensor} onPress={() => setOpen(sensor)} />
      ))}
      {open && <SensorSheet sensor={open} onClose={() => setOpen(null)} />}
    </Screen>
  );
}
