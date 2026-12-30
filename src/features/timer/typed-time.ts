const DIGITS = 6;

/** Digits enter from the right, like in a microwave: "530" is 5 minutes and 30 seconds. */
export function typeDigit(digits: string, key: string): string {
  return key === 'back' ? digits.slice(0, -1) : (digits + key).replace(/^0+/, '').slice(0, DIGITS);
}

function partsOf(digits: string): readonly [hours: string, minutes: string, seconds: string] {
  const padded = digits.padStart(DIGITS, '0');

  return [padded.slice(0, 2), padded.slice(2, 4), padded.slice(4)];
}

export function typedText(digits: string): string {
  return partsOf(digits).join(':');
}

export function typedDuration(digits: string): number {
  const [hours, minutes, seconds] = partsOf(digits);

  return ((Number(hours) * 60 + Number(minutes)) * 60 + Number(seconds)) * 1000;
}
