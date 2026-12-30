import { useState } from 'react';
import { Chart } from '@/shared/chart/chart';
import { phone } from '@/shared/phone/phone';
import { saveText } from '@/shared/phone/save-text';
import { Button } from '@/shared/ui/button';
import { Facts } from '@/shared/ui/facts';
import { Note } from '@/shared/ui/note';
import { Screen } from '@/shared/ui/screen';
import { Section } from '@/shared/ui/section';
import { useSampled } from '@/shared/ui/use-sampled';
import { batteryFacts } from './battery-facts';
import { BatteryLog, LOG_SECONDS } from './battery-log';
import { deviceFacts } from './device-facts';

const READ_MS = 1000;

export function DeviceScreen() {
  const [log] = useState(() => new BatteryLog());
  const [device] = useState(() => deviceFacts(phone.device()));
  const { battery, points } = useSampled(READ_MS, () => log.read());
  const charge = batteryFacts(battery);

  return (
    <Screen keepAwake>
      <Note>Corrente da bateria no último minuto. Troque de cabo ou carregador e compare.</Note>
      <Chart
        label="Corrente da bateria no último minuto"
        points={points}
        colors={['accent']}
        seconds={LOG_SECONDS}
        minimumSpan={100}
        digits={0}
      />
      <Facts values={charge} />
      <Section>Aparelho</Section>
      <Facts values={device} />
      <Button
        label="Exportar ficha"
        onPress={() =>
          void saveText(
            'grkit-aparelho.txt',
            'text/plain',
            [...device, ...charge].map((fact) => fact.join(': ')).join('\n'),
          )
        }
      />
    </Screen>
  );
}
