export function shortDate(time: number): string {
  return new Date(time).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });
}

/** Local date and time that fit in a file name. */
export function stamp(time: number): string {
  const local = time - new Date(time).getTimezoneOffset() * 60000;

  return new Date(local).toISOString().slice(0, 19).replace(/[:T]/g, '-');
}

export function isSameDay(a: number, b: number): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}
