import type { Reading } from './read-level';

type Show = (degrees: number) => string;

export function sidesText({ bubble, levelX }: Reading, show: Show): string {
  return levelX ? 'lados: nivelado' : `${bubble.x > 0 ? 'direita' : 'esquerda'} mais alta ${show(bubble.x)}`;
}

export function frontText({ bubble, levelY }: Reading, show: Show): string {
  if (bubble.standing) {
    return levelY ? 'frente e trás: no prumo' : `caindo pra ${bubble.y > 0 ? 'frente' : 'trás'} ${show(bubble.y)}`;
  }

  return levelY ? 'ponta e base: nivelado' : `${bubble.y > 0 ? 'ponta' : 'base'} mais alta ${show(bubble.y)}`;
}

export function edgeText({ edge, levelX }: Reading): string {
  if (levelX) {
    return 'nivelado';
  }

  return edge.deviation > 0 ? 'lado direito mais alto' : 'lado esquerdo mais alto';
}
