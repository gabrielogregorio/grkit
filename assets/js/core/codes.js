// Turns the raw text of a scanned code into a title, readable fields and safe actions. Pure, tested in Node.
const DAY = 86400000;
const FORMATS = {
  QR_CODE: 'QR Code', DATA_MATRIX: 'Data Matrix', AZTEC: 'Aztec', PDF_417: 'PDF417', MAXICODE: 'MaxiCode', EAN_13: 'EAN-13', EAN_8: 'EAN-8', UPC_A: 'UPC-A', UPC_E: 'UPC-E',
  CODE_39: 'Code 39', CODE_93: 'Code 93', CODE_128: 'Code 128', CODABAR: 'Codabar', ITF: 'ITF', RSS_14: 'GS1 DataBar', RSS_EXPANDED: 'GS1 DataBar expandido', UPC_EAN_EXTENSION: 'Extensão EAN',
};
// These have no mandatory check digit, so one frame alone can misread them.
const WEAK = new Set(['ITF', 'CODABAR', 'CODE_39', 'RSS_14', 'RSS_EXPANDED', 'UPC_E', 'UPC_EAN_EXTENSION']);

export const formatName = (format) => FORMATS[format] || format;
export const needsSecondLook = (format) => WEAK.has(format);
const money = (value) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');

function mod10(digits) {
  let sum = 0;
  [...digits].reverse().forEach((digit, position) => {
    const product = Number(digit) * (position % 2 === 0 ? 2 : 1);
    sum += product > 9 ? product - 9 : product;
  });

  return (10 - (sum % 10)) % 10;
}

function mod11Sum(digits) {
  return [...digits].reverse().reduce((sum, digit, position) => sum + Number(digit) * (2 + (position % 8)), 0) % 11;
}

/** The due-date counter ran out on 2025-02-21 and restarted at 1000: of the two readings, the one nearest to today is right. */
function dueDate(factor, now) {
  if (factor === 0) {
    return null;
  }
  const first = Date.UTC(1997, 9, 7) + factor * DAY;
  const second = Date.UTC(2025, 1, 22) + (factor - 1000) * DAY;
  const chosen = Math.abs(first - now) < Math.abs(second - now) ? first : second;

  return new Date(chosen).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

/** Typed line and amounts of a Brazilian payment slip from its 44-digit bar code, or null when the check digit fails. */
export function boleto(code, now = Date.now()) {
  if (!/^\d{44}$/.test(code)) {
    return null;
  }
  if (code[0] === '8') {
    const byTen = code[2] === '6' || code[2] === '7';
    const check = (digits) => {
      if (byTen) {
        return mod10(digits);
      }
      const rest = mod11Sum(digits);

      return rest < 2 ? 0 : 11 - rest;
    };
    if (!'6789'.includes(code[2]) || check(code.slice(0, 3) + code.slice(4)) !== Number(code[3])) {
      return null;
    }
    const line = [0, 11, 22, 33].map((from) => `${code.slice(from, from + 11)}-${check(code.slice(from, from + 11))}`).join(' ');

    return { line, value: code[2] === '6' || code[2] === '8' ? Number(code.slice(4, 15)) / 100 : null, due: null, kind: 'Conta ou tributo' };
  }
  const rest = 11 - mod11Sum(code.slice(0, 4) + code.slice(5));
  if ((rest === 0 || rest > 9 ? 1 : rest) !== Number(code[4])) {
    return null;
  }
  const field = (digits) => `${digits.slice(0, 5)}.${digits.slice(5)}${mod10(digits)}`;
  const line = [field(code.slice(0, 4) + code.slice(19, 24)), field(code.slice(24, 34)), field(code.slice(34)), code[4], code.slice(5, 19)].join(' ');

  return { line, value: Number(code.slice(9, 19)) / 100 || null, due: dueDate(Number(code.slice(5, 9)), now), kind: `Boleto do banco ${code.slice(0, 3)}` };
}

function tags(text) {
  const values = {};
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

export function crc16(text) {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function pix(text) {
  const values = tags(text);
  const account = Object.entries(values).filter(([tag]) => tag >= '26' && tag <= '51').map(([, value]) => tags(value)).find((inner) => /^br\.gov\.bcb\.pix$/i.test(inner['00'] || ''));
  if (!account) {
    return null;
  }
  const intact = crc16(text.slice(0, -4)) === text.slice(-4).toUpperCase();

  return { title: 'Pix', fields: [['Quem recebe', values['59']], ['Cidade', values['60']], ['Valor', values['54'] ? money(Number(values['54'])) : 'definido por quem paga ou pelo banco'], ['Chave', account['01']], ['Endereço', account['25']], ['Código', intact ? 'íntegro' : 'corrompido, não pague']], copyLabel: 'Copiar Pix copia e cola' };
}

function wifi(text) {
  const values = {};
  for (const [, key, value] of text.slice(5).matchAll(/([A-Z]\w*):((?:\\.|[^;\\])*);/g)) {
    values[key] = value.replace(/\\(.)/g, '$1');
  }

  return { title: 'Rede Wi-Fi', fields: [['Rede', values.S], ['Senha', values.P], ['Segurança', values.T && values.T !== 'nopass' ? values.T : 'aberta, sem senha']], copy: values.P || values.S, copyLabel: values.P ? 'Copiar senha' : 'Copiar nome', wifi: true };
}

function contact(text) {
  const read = (pattern) => text.match(pattern)?.[1].trim().replace(/\\([,;])/g, '$1').replace(/;+/g, ' ').trim();
  const card = text.startsWith('MECARD:');
  const phone = read(card ? /TEL:([^;]+);/ : /^(?:item\d+\.)?TEL[^:\n]*:(?:tel:)?(.+)$/im);

  return { title: 'Contato', fields: [['Nome', read(card ? /N:([^;]+);/ : /^FN[^:\n]*:(.+)$/im)], ['Telefone', phone], ['E-mail', read(card ? /EMAIL:([^;]+);/ : /^EMAIL[^:\n]*:(.+)$/im)], ['Empresa', read(/^ORG[^:\n]*:(.+)$/im)]], link: phone && `tel:${phone.replace(/[^\d+*#]/g, '')}`, linkLabel: 'Ligar' };
}

export function describe(text, format, now = Date.now()) {
  const plain = { title: formatName(format), fields: [], copy: text, copyLabel: 'Copiar' };
  const build = (result) => ({ ...plain, ...result, fields: (result.fields || []).filter(([, value]) => value) });
  if (/^0002\d\d/.test(text)) {
    return build(pix(text) || { title: 'Pagamento (EMV)' });
  }
  const slip = (format === 'ITF' || format === 'CODE_128') && boleto(text, now);
  if (slip) {
    return build({ title: slip.kind, fields: [['Linha digitável', slip.line], ['Valor', slip.value && money(slip.value)], ['Vencimento', slip.due]], copy: slip.line.replace(/\D/g, ''), copyLabel: 'Copiar linha digitável' });
  }
  if (/^WIFI:/i.test(text)) {
    return build(wifi(text));
  }
  if (/^(BEGIN:VCARD|MECARD:)/i.test(text)) {
    return build(contact(text));
  }
  if (/^https?:\/\//i.test(text)) {
    try {
      const { hostname, protocol, username } = new URL(text);

      return build({ title: 'Link', fields: [['Site', hostname], ['Atenção', username ? 'o endereço tenta disfarçar o site verdadeiro' : protocol === 'http:' ? 'sem criptografia (http)' : '']], link: text, linkLabel: 'Abrir link' });
    } catch {
      return build({ title: 'Link inválido' });
    }
  }
  const direct = [[/^tel:/i, 'Telefone', 'Ligar'], [/^mailto:/i, 'E-mail', 'Escrever e-mail'], [/^smsto?:/i, 'Mensagem', 'Abrir mensagem'], [/^geo:/i, 'Lugar no mapa', 'Abrir no mapa']].find(([pattern]) => pattern.test(text));
  if (direct) {
    return build({ title: direct[1], link: text.replace(/^[a-z]+:/i, (scheme) => scheme.toLowerCase()), linkLabel: direct[2] });
  }
  if (['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E'].includes(format)) {
    const book = format === 'EAN_13' && /^97[89]/.test(text);
    const brazil = format === 'EAN_13' && /^(789|790)/.test(text);

    return build({ title: book ? 'Livro (ISBN)' : 'Produto', fields: [['Registro', brazil ? 'empresa filiada no Brasil' : '']], link: `https://www.google.com/search?q=${text}`, linkLabel: 'Pesquisar na internet' });
  }

  return build({});
}
