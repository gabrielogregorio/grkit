import { useState } from 'react';
import { clockText } from '@/shared/format/clock-text';
import { formatNumber, formatReading } from '@/shared/format/format-number';
import { clamp } from '@/shared/math/angles';
import { useSetting } from '@/shared/settings/use-setting';
import { BigNumber } from '@/shared/ui/big-number';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Note } from '@/shared/ui/note';
import { Readouts } from '@/shared/ui/readouts';
import { Screen } from '@/shared/ui/screen';
import { Warning } from '@/shared/ui/warning';
import { USUAL_HEIGHT, heightSetting } from './settings';
import { useSteps } from './use-steps';
import { walkedKilometers } from './walk';

const [SHORTEST, TALLEST] = [80, 230];

export function StepsScreen() {
  const { refused, total, steps, elapsed, pace, restart } = useSteps();
  const [height, setHeight] = useSetting(heightSetting);
  const [typed, setTyped] = useState(String(height));
  const settleHeight = (): void => {
    const next = clamp(Number(typed) || USUAL_HEIGHT, SHORTEST, TALLEST);
    setHeight(next);
    setTyped(String(next));
  };

  return (
    <Screen>
      {refused && <Warning>O contador de passos precisa da permissão de atividade física.</Warning>}
      <BigNumber value={formatReading(steps)} unit="passos" />
      <Readouts
        values={[
          ['Distância', steps === null ? '-' : `${formatNumber(walkedKilometers(steps, height), 2)} km`],
          ['Ritmo', pace === null ? 'parado' : `${formatNumber(pace)}/min`],
          ['Desde o início', steps === null ? '-' : clockText(elapsed)],
          ['Desde que o celular ligou', formatReading(total)],
        ]}
      />
      <Button label="Começar do zero" kind="primary" onPress={restart} />
      <Field
        label="Sua altura em cm (para estimar a distância)"
        numeric
        value={typed}
        onChange={setTyped}
        onDone={settleHeight}
      />
      <Note>Quem conta é o chip do celular: pode fechar o app e apagar a tela que a contagem continua.</Note>
    </Screen>
  );
}
