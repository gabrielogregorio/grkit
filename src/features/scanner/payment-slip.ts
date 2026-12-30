const DAY = 86400000;

function mod10(digits: string): number {
  let sum = 0;
  Array.from(digits)
    .reverse()
    .forEach((digit, position) => {
      const product = Number(digit) * (position % 2 === 0 ? 2 : 1);
      sum += product > 9 ? product - 9 : product;
    });

  return (10 - (sum % 10)) % 10;
}

function mod11Sum(digits: string): number {
  return (
    Array.from(digits)
      .reverse()
      .reduce((sum, digit, position) => sum + Number(digit) * (2 + (position % 8)), 0) % 11
  );
}

/** The due-date counter ran out on 2025-02-21 and restarted at 1000: of the two readings, the one nearest to today is right. */
function dueDate(factor: number, now: number): string | null {
  if (factor === 0) {
    return null;
  }
  const first = Date.UTC(1997, 9, 7) + factor * DAY;
  const second = Date.UTC(2025, 1, 22) + (factor - 1000) * DAY;
  const chosen = Math.abs(first - now) < Math.abs(second - now) ? first : second;

  return new Date(chosen).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

export interface Slip {
  readonly kind: string;
  readonly line: string;
  readonly value: number | null;
  readonly due: string | null;
}

/** Utility bills and taxes: the check digit rule and the meaning of the amount depend on the third digit. */
function utilitySlip(code: string): Slip | null {
  const rule = code.charAt(2);
  const byTen = rule === '6' || rule === '7';
  const check = (digits: string): number => {
    if (byTen) {
      return mod10(digits);
    }
    const rest = mod11Sum(digits);

    return rest < 2 ? 0 : 11 - rest;
  };
  if (!'6789'.includes(rule) || check(code.slice(0, 3) + code.slice(4)) !== Number(code[3])) {
    return null;
  }
  const fields = [code.slice(0, 11), code.slice(11, 22), code.slice(22, 33), code.slice(33)];
  const inReais = rule === '6' || rule === '8';

  return {
    kind: 'Conta ou tributo',
    line: fields.map((field) => `${field}-${check(field)}`).join(' '),
    value: inReais ? Number(code.slice(4, 15)) / 100 : null,
    due: null,
  };
}

function bankSlip(code: string, now: number): Slip | null {
  const rest = 11 - mod11Sum(code.slice(0, 4) + code.slice(5));
  const expected = rest === 0 || rest > 9 ? 1 : rest;
  if (expected !== Number(code[4])) {
    return null;
  }
  const field = (digits: string): string => `${digits.slice(0, 5)}.${digits.slice(5)}${mod10(digits)}`;

  return {
    kind: `Boleto do banco ${code.slice(0, 3)}`,
    line: [
      field(code.slice(0, 4) + code.slice(19, 24)),
      field(code.slice(24, 34)),
      field(code.slice(34)),
      code.charAt(4),
      code.slice(5, 19),
    ].join(' '),
    value: Number(code.slice(9, 19)) / 100 || null,
    due: dueDate(Number(code.slice(5, 9)), now),
  };
}

/** Typed line and amounts of a Brazilian payment slip from its 44-digit bar code, or null when the check digit fails. */
export function paymentSlip(code: string, now = Date.now()): Slip | null {
  if (!/^\d{44}$/.test(code)) {
    return null;
  }

  return code.startsWith('8') ? utilitySlip(code) : bankSlip(code, now);
}
