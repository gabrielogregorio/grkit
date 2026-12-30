const pad = (value: number): string => String(value).padStart(2, '0');

/** Minutes and seconds, with hours only when there are some: "01:05", "2:01:05" or "01:05,37". */
export function clockText(milliseconds: number, withHundredths = false): string {
  const hundredths = Math.floor(Math.max(0, milliseconds) / 10);
  const total = Math.floor(hundredths / 100);
  const hours = Math.floor(total / 3600);
  const minutes = pad(Math.floor((total % 3600) / 60));
  const base = `${hours > 0 ? `${hours}:` : ''}${minutes}:${pad(total % 60)}`;

  return withHundredths ? `${base},${pad(hundredths % 100)}` : base;
}
