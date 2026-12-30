import type { TapMode } from './settings';

export const MODES: readonly { readonly id: TapMode; readonly label: string; readonly about: string }[] = [
  { id: 'single', label: 'Um ponto', about: 'Toca sempre no mesmo lugar.' },
  {
    id: 'sequence',
    label: 'Em sequência',
    about: 'Toca no ponto 1, depois no 2, no 3 e volta ao começo. Até 20 pontos.',
  },
  {
    id: 'together',
    label: 'Todos juntos',
    about: 'Toca em todos os pontos ao mesmo tempo, como vários dedos. Até 10 pontos.',
  },
  { id: 'swipe', label: 'Deslizar', about: 'Arrasta o dedo do ponto 1 até o último, passando pelos do meio.' },
  { id: 'hold', label: 'Segurar', about: 'Mantém o dedo apertado no ponto, solta e repete.' },
];
