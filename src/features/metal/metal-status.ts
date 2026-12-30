interface Situation {
  readonly settled: boolean;
  readonly lesson: number | null;
  readonly alert: boolean;
}

export function metalStatus({ settled, lesson, alert }: Situation): string {
  if (!settled) {
    return 'Lendo o ambiente. Fique longe de metal.';
  }
  if (lesson !== null) {
    return `Ande e mexa o celular longe de metal: ${lesson} s`;
  }

  return alert ? 'Metal por perto' : 'Nada por perto';
}
