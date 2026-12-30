import { contact } from './contact';
import type { Description, Draft } from './description';
import { formatName } from './formats';
import { money } from './money';
import { paymentSlip } from './payment-slip';
import { pix } from './pix';
import { PRODUCTS, product } from './product';
import { webLink } from './web-link';
import { wifi } from './wifi';

const DIRECT_LINKS = [
  { pattern: /^tel:/i, title: 'Telefone', label: 'Ligar' },
  { pattern: /^mailto:/i, title: 'E-mail', label: 'Escrever e-mail' },
  { pattern: /^smsto?:/i, title: 'Mensagem', label: 'Abrir mensagem' },
  { pattern: /^geo:/i, title: 'Lugar no mapa', label: 'Abrir no mapa' },
];

function interpret(text: string, format: string, now: number): Draft {
  if (/^0002\d\d/.test(text)) {
    return pix(text) ?? { title: 'Pagamento (EMV)' };
  }
  const slip = format === 'ITF' || format === 'CODE_128' ? paymentSlip(text, now) : null;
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

/** Turns the raw text of a code into a title, readable fields and safe actions. */
export function describeCode(text: string, format: string, now = Date.now()): Description {
  const { fields = [], ...draft } = interpret(text, format, now);

  return {
    title: formatName(format),
    copy: text,
    copyLabel: 'Copiar',
    ...draft,
    fields: fields.flatMap(([name, value]) => (value ? [[name, value] as const] : [])),
  };
}
