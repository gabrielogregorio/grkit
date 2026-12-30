import type { Draft } from './description';

export const PRODUCTS = new Set(['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E']);

export function product(text: string, format: string): Draft {
  const isBook = format === 'EAN_13' && /^97[89]/.test(text);
  const isBrazilian = format === 'EAN_13' && /^(789|790)/.test(text);

  return {
    title: isBook ? 'Livro (ISBN)' : 'Produto',
    fields: [['Registro', isBrazilian && 'empresa filiada no Brasil']],
    link: { address: `https://www.google.com/search?q=${text}`, label: 'Pesquisar na internet' },
  };
}
