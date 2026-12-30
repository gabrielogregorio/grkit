// Turns the raw text of a scanned code into a title, readable fields and safe actions.
const DAY = 86400000;
const FORMATS: Readonly<Record<string, string>> = {
  QR_CODE: 'QR Code',
  DATA_MATRIX: 'Data Matrix',
  AZTEC: 'Aztec',
  PDF_417: 'PDF417',
  MAXICODE: 'MaxiCode',
  EAN_13: 'EAN-13',
  EAN_8: 'EAN-8',
  UPC_A: 'UPC-A',
  UPC_E: 'UPC-E',
  CODE_39: 'Code 39',
  CODE_93: 'Code 93',
  CODE_128: 'Code 128',
  CODABAR: 'Codabar',
  ITF: 'ITF',
  RSS_14: 'GS1 DataBar',
  RSS_EXPANDED: 'GS1 DataBar expandido',
  UPC_EAN_EXTENSION: 'Extensão EAN',
};
// These have no mandatory check digit, so one frame alone can misread them.
const WEAK = new Set(['ITF', 'CODABAR', 'CODE_39', 'RSS_14', 'RSS_EXPANDED', 'UPC_E', 'UPC_EAN_EXTENSION']);

export const formatName = (format: string): string => FORMATS[format] ?? format;
export const needsSecondLook = (format: string): boolean => WEAK.has(format);
const money = (value: number): string =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');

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
export function boleto(code: string, now = Date.now()): Slip | null {
  if (!/^\d{44}$/.test(code)) {
    return null;
  }

  return code.startsWith('8') ? utilitySlip(code) : bankSlip(code, now);
}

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

export function crc16(text: string): string {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0');
}

type Field = readonly [name: string, value: string | null | undefined | false];

/** What a tool shows and offers for one code. */
export interface Description {
  readonly title: string;
  readonly fields: readonly (readonly [name: string, value: string])[];
  readonly copy: string;
  readonly copyLabel: string;
  readonly link?: { readonly address: string; readonly label: string };
  readonly wifi?: boolean;
}
type Draft = Partial<Omit<Description, 'fields'>> & { readonly fields?: readonly Field[] };

const PIX = /^br\.gov\.bcb\.pix$/i;

function pix(text: string): Draft | null {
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

function wifi(text: string): Draft {
  const pairs = [...text.slice('WIFI:'.length).matchAll(/([A-Z]\w*):((?:\\.|[^;\\])*);/g)];
  const values = new Map(pairs.map(([, key = '', value = '']) => [key, value.replace(/\\(.)/g, '$1')]));
  const [network, password, security] = [values.get('S') ?? '', values.get('P') ?? '', values.get('T') ?? ''];
  const open = security === '' || security === 'nopass';

  return {
    title: 'Rede Wi-Fi',
    fields: [
      ['Rede', network],
      ['Senha', password],
      ['Segurança', open ? 'aberta, sem senha' : security],
    ],
    copy: password || network,
    copyLabel: password ? 'Copiar senha' : 'Copiar nome',
    wifi: true,
  };
}

function contact(text: string): Draft {
  const read = (pattern: RegExp): string | undefined =>
    pattern
      .exec(text)?.[1]
      ?.trim()
      .replace(/\\([,;])/g, '$1')
      .replace(/;+/g, ' ')
      .trim();
  const card = /^MECARD:/i.test(text);
  const phone = read(card ? /TEL:([^;]+);/ : /^(?:item\d+\.)?TEL[^:\n]*:(?:tel:)?(.+)$/im);

  return {
    title: 'Contato',
    fields: [
      ['Nome', read(card ? /N:([^;]+);/ : /^FN[^:\n]*:(.+)$/im)],
      ['Telefone', phone],
      ['E-mail', read(card ? /EMAIL:([^;]+);/ : /^EMAIL[^:\n]*:(.+)$/im)],
      ['Empresa', read(/^ORG[^:\n]*:(.+)$/im)],
    ],
    ...(phone && { link: { address: `tel:${phone.replace(/[^\d+*#]/g, '')}`, label: 'Ligar' } }),
  };
}

function warningOf({ protocol, username }: URL): string {
  if (username) {
    return 'o endereço tenta disfarçar o site verdadeiro';
  }

  return protocol === 'http:' ? 'sem criptografia (http)' : '';
}

function parseAddress(text: string): URL | null {
  try {
    return new URL(text);
  } catch {
    return null;
  }
}

function webLink(text: string): Draft {
  const address = parseAddress(text);
  if (!address) {
    return { title: 'Link inválido' };
  }

  return {
    title: 'Link',
    fields: [
      ['Site', address.hostname],
      ['Atenção', warningOf(address)],
    ],
    link: { address: text, label: 'Abrir link' },
  };
}

const DIRECT_LINKS = [
  { pattern: /^tel:/i, title: 'Telefone', label: 'Ligar' },
  { pattern: /^mailto:/i, title: 'E-mail', label: 'Escrever e-mail' },
  { pattern: /^smsto?:/i, title: 'Mensagem', label: 'Abrir mensagem' },
  { pattern: /^geo:/i, title: 'Lugar no mapa', label: 'Abrir no mapa' },
];
const PRODUCTS = new Set(['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E']);

function product(text: string, format: string): Draft {
  const isBook = format === 'EAN_13' && /^97[89]/.test(text);
  const isBrazilian = format === 'EAN_13' && /^(789|790)/.test(text);

  return {
    title: isBook ? 'Livro (ISBN)' : 'Produto',
    fields: [['Registro', isBrazilian && 'empresa filiada no Brasil']],
    link: { address: `https://www.google.com/search?q=${text}`, label: 'Pesquisar na internet' },
  };
}

function interpret(text: string, format: string, now: number): Draft {
  if (/^0002\d\d/.test(text)) {
    return pix(text) ?? { title: 'Pagamento (EMV)' };
  }
  const slip = format === 'ITF' || format === 'CODE_128' ? boleto(text, now) : null;
  if (slip) {
    return {
      title: slip.kind,
      fields: [
        ['Linha digitável', slip.line],
        ['Valor', slip.value !== null && money(slip.value)],
        ['Vencimento', slip.due],
      ],
      copy: slip.line.replace(/\D/g, ''),
      copyLabel: 'Copiar linha digitável',
    };
  }
  if (/^WIFI:/i.test(text)) {
    return wifi(text);
  }
  if (/^(BEGIN:VCARD|MECARD:)/i.test(text)) {
    return contact(text);
  }
  if (/^https?:\/\//i.test(text)) {
    return webLink(text);
  }
  const direct = DIRECT_LINKS.find(({ pattern }) => pattern.test(text));
  if (direct) {
    return {
      title: direct.title,
      link: { address: text.replace(/^[a-z]+:/i, (scheme) => scheme.toLowerCase()), label: direct.label },
    };
  }

  return PRODUCTS.has(format) ? product(text, format) : {};
}

export function describe(text: string, format: string, now = Date.now()): Description {
  const { fields = [], ...draft } = interpret(text, format, now);

  return {
    title: formatName(format),
    copy: text,
    copyLabel: 'Copiar',
    ...draft,
    fields: fields.flatMap(([name, value]) => (value ? [[name, value] as const] : [])),
  };
}
