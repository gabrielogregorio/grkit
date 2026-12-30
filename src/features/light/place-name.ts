const PLACES = [
  { limit: 5, name: 'Quase escuro' },
  { limit: 50, name: 'Corredor, luz de descanso' },
  { limit: 150, name: 'Sala à noite' },
  { limit: 300, name: 'Cozinha, banheiro' },
  { limit: 500, name: 'Bom para ler e trabalhar' },
  { limit: 1000, name: 'Bancada, trabalho fino' },
  { limit: 5000, name: 'Perto da janela' },
  { limit: 20000, name: 'Dia nublado, sombra' },
];

/** Where one usually finds this much light. */
export function placeName(lux: number): string {
  return PLACES.find(({ limit }) => lux <= limit)?.name ?? 'Sol direto';
}
