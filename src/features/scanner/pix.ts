import { crc16 } from './crc16';
import type { Draft } from './description';
import { money } from './money';

const PIX = /^br\.gov\.bcb\.pix$/i;

/** Reads a chain of two-digit tag, two-digit size and value. */
function tags(text: string): Partial<Record<string, string>> {
  const values: Record<string, string> = {};
  for (let at = 0; at + 4 <= text.length;) {
    const size = Number(text.slice(at + 2, at + 4));
    if (!Number.isInteger(size)) {
      break;
    }
    values[text.slice(at, at + 2)] = text.slice(at + 4, at + 4 + size);
    at += 4 + size;
  }

  return values;
}

export function pix(text: string): Draft | null {
  const values = tags(text);
  const account = Object.entries(values)
    .filter(([tag]) => tag >= '26' && tag <= '51')
    .map(([, value]) => tags(value ?? ''))
    .find((inner) => PIX.test(inner['00'] ?? ''));
  if (!account) {
    return null;
  }
  const intact = crc16(text.slice(0, -4)) === text.slice(-4).toUpperCase();
  const value = values['54'];

  return {
    title: 'Pix',
    fields: [
      ['Quem recebe', values['59']],
      ['Cidade', values['60']],
      ['Valor', value ? money(Number(value)) : 'definido por quem paga ou pelo banco'],
      ['Chave', account['01']],
      ['Endereço', account['25']],
      ['Código', intact ? 'íntegro' : 'corrompido, não pague'],
    ],
    copyLabel: 'Copiar Pix copia e cola',
  };
}
