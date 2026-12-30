import type { Draft } from './description';

export function wifi(text: string): Draft {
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
