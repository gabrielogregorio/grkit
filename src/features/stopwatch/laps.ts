export interface Lap {
  readonly number: number;
  readonly duration: number;
  readonly mark: number;
  readonly rank: 'best' | 'worst' | null;
}

function rankOf(duration: number, best: number, worst: number): Lap['rank'] {
  if (best === worst) {
    return null;
  }
  if (duration === best) {
    return 'best';
  }

  return duration === worst ? 'worst' : null;
}

export function lapsOf(marks: readonly number[]): Lap[] {
  const durations = marks.map((mark, index) => mark - (marks[index - 1] ?? 0));
  const best = Math.min(...durations);
  const worst = Math.max(...durations);

  return marks.map((mark, index) => {
    const duration = mark - (marks[index - 1] ?? 0);

    return { number: index + 1, duration, mark, rank: rankOf(duration, best, worst) };
  });
}
