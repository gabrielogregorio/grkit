// The one permission shared by the tools that work over other apps.
import { native } from './native.ts';
import { button, h } from './ui.ts';

export function accessCard(): HTMLDivElement {
  return h(
    'div',
    { class: 'stack-box' },
    h(
      'p',
      { class: 'warning' },
      'Falta permitir uma vez: em Acessibilidade, entre em Apps instalados, GRKit, e ligue. Vale para o autoclicker e a luz noturna. O GRKit não lê a tela.',
    ),
    button('Abrir Acessibilidade', () => native.openAccessibilitySettings(), 'primary'),
  );
}
