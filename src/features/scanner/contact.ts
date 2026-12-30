import type { Draft } from './description';

export function contact(text: string): Draft {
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
