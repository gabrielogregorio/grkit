import { useState, type ComponentType } from 'react';
import { formatNumber } from '@/shared/format/format-number';
import { phone } from '@/shared/phone/phone';
import { TouchTest } from '@/shared/touch/touch-test';
import { ListRow } from '@/shared/ui/list-row';
import { Note } from '@/shared/ui/note';
import { Screen } from '@/shared/ui/screen';
import { BrightnessTest } from './brightness-test';
import { FingersTest } from './fingers-test';
import type { ScreenTestProps } from './paged-test';
import { BurnInTest, DeadPixelsTest, GradientTest, ShadesTest, SharpnessTest } from './plain-tests';
import { SmoothnessTest } from './smoothness-test';

interface ScreenTest {
  readonly name: string;
  readonly detail: string;
  readonly Test: ComponentType<ScreenTestProps>;
}

const TESTS: readonly ScreenTest[] = [
  { name: 'Pixels mortos', detail: 'Cores puras em tela cheia', Test: DeadPixelsTest },
  { name: 'Tela marcada (burn-in)', detail: 'Tons lisos que revelam fantasmas', Test: BurnInTest },
  { name: 'Toque na tela inteira', detail: 'Acha área que não responde', Test: TouchTest },
  { name: 'Vários dedos', detail: 'Quantos toques ao mesmo tempo', Test: FingersTest },
  { name: 'Fluidez', detail: 'Quadros por segundo de verdade', Test: SmoothnessTest },
  { name: 'Degradê', detail: 'Faixas e saltos de cor', Test: GradientTest },
  { name: 'Preto e branco extremos', detail: 'Detalhe em sombra e em luz', Test: ShadesTest },
  { name: 'Nitidez', detail: 'Grade de 1 pixel e texto pequeno', Test: SharpnessTest },
  { name: 'Brilho', detail: 'Do mínimo ao máximo', Test: BrightnessTest },
];

export function ScreensScreen() {
  const [{ widthPixels, heightPixels, ydpi, refreshRate }] = useState(() => phone.device());
  const [open, setOpen] = useState<ScreenTest | null>(null);

  return (
    <>
      <Screen>
        <Note>
          {`${widthPixels} x ${heightPixels}, ${formatNumber(ydpi)} pontos por polegada, ${formatNumber(refreshRate)} Hz agora`}
        </Note>
        {TESTS.map((test) => (
          <ListRow key={test.name} title={test.name} detail={test.detail} value="›" onPress={() => setOpen(test)} />
        ))}
      </Screen>
      {open && <open.Test onClose={() => setOpen(null)} />}
    </>
  );
}
