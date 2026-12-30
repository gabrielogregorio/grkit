const PLACES = [
  { limit: 30, name: 'Quarto silencioso' },
  { limit: 45, name: 'Casa quieta' },
  { limit: 60, name: 'Conversa' },
  { limit: 70, name: 'Rua, restaurante' },
  { limit: 85, name: 'Trânsito pesado' },
  { limit: 100, name: 'Prejudica a audição em exposição longa' },
];

/** Where one usually hears this much sound. */
export function placeName(level: number): string {
  return PLACES.find(({ limit }) => level <= limit)?.name ?? 'Prejudica a audição em minutos';
}
