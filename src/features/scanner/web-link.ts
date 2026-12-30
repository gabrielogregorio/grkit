import type { Draft } from './description';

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

export function webLink(text: string): Draft {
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
