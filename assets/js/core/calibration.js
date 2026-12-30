// Turnaround calibration shared by the level tools: same spot, two readings, phone turned in between.
import { button, h, preferences, sheet, toast } from './ui.js';
import { edgeAngles, surfaceAngles, turnaroundOffset } from './math.js';

const FACTORY = { x: 0, y: 0, edge: 0 };

export function levelOffsets() {
  return { ...FACTORY, ...preferences.get('levelOffsets', FACTORY) };
}

export function openCalibration(surface, readGravity, onChange) {
  let first = null;
  const save = (offsets, close) => {
    preferences.set('levelOffsets', offsets);
    onChange(offsets);
    close();
  };
  sheet(surface ? 'Calibrar deitado' : 'Calibrar em pé', (close) => {
    const guide = h('p', {}, surface
      ? '1 de 2: deixe o celular deitado na mesa, parado, e toque em Ler.'
      : '1 de 2: encoste a borda do celular na parede ou no batente, parado, e toque em Ler.');
    const read = button('Ler', () => {
      const angles = surface ? surfaceAngles(readGravity()) : { x: edgeAngles(readGravity()).deviation, y: 0 };
      if (!first) {
        first = angles;
        guide.textContent = surface
          ? '2 de 2: gire o celular meia volta no mesmo lugar, sem virar a tela, e toque em Ler.'
          : '2 de 2: vire o celular de costas (tela pra trás), mesma borda e mesmo ponto, e toque em Ler.';
        return;
      }
      const result = turnaroundOffset(first, angles);
      save(surface ? { ...levelOffsets(), x: result.x, y: result.y } : { ...levelOffsets(), edge: result.x }, close);
      toast('Calibrado. A mesa nem precisava estar nivelada.');
    }, 'primary');

    return [guide, read, button('Voltar ao padrão de fábrica', () => save({ ...FACTORY }, close))];
  });
}
