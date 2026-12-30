// Turnaround calibration of the level: same spot, two readings, phone turned in between.
import { edgeAngles, surfaceAngles, turnaroundOffset } from './math.ts';
import { preferences } from './settings.ts';
import type { Axes, Offsets, Point } from './types.ts';
import { button, h, sheet, toast } from './ui.ts';

const LYING = {
  title: 'Calibrar deitado',
  first: '1 de 2: deixe o celular deitado na mesa, parado, e toque em Ler.',
  second: '2 de 2: gire o celular meia volta no mesmo lugar, sem virar a tela, e toque em Ler.',
};
const STANDING = {
  title: 'Calibrar em pé',
  first: '1 de 2: encoste a borda do celular na parede ou no batente, parado, e toque em Ler.',
  second: '2 de 2: vire o celular de costas (tela pra trás), mesma borda e mesmo ponto, e toque em Ler.',
};

export function openCalibration(lying: boolean, readGravity: () => Axes, onChange: (offsets: Offsets) => void): void {
  const words = lying ? LYING : STANDING;
  let first: Point | null = null;
  const save = (offsets: Offsets): void => {
    preferences.set('levelOffsets', offsets);
    onChange(offsets);
  };
  sheet(words.title, (close) => {
    const guide = h('p', {}, words.first);
    const read = button(
      'Ler',
      () => {
        const angles = lying ? surfaceAngles(readGravity()) : { x: edgeAngles(readGravity()).deviation, y: 0 };
        if (!first) {
          first = angles;
          guide.textContent = words.second;

          return;
        }
        const { x, y } = turnaroundOffset(first, angles);
        const old = preferences.get('levelOffsets');
        save(lying ? { ...old, x, y } : { ...old, edge: x });
        close();
        toast('Calibrado. A mesa nem precisava estar nivelada.');
      },
      'primary',
    );
    const factory = button('Voltar ao padrão de fábrica', () => {
      save(preferences.standard('levelOffsets'));
      close();
    });

    return [guide, read, factory];
  });
}
