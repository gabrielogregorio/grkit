import { formatNumber } from '@/shared/format/format-number';
import type { Device } from '@/shared/phone/answers';
import type { Fact } from '@/shared/ui/facts';

const FEATURES: Readonly<Record<string, string>> = {
  'android.hardware.nfc': 'NFC',
  'android.hardware.bluetooth_le': 'Bluetooth LE',
  'android.hardware.wifi': 'Wi-Fi',
  'android.hardware.fingerprint': 'Leitor de digital',
  'android.hardware.camera.flash': 'Flash',
  'android.hardware.location.gps': 'GPS',
  'android.hardware.telephony': 'Telefonia',
  'android.hardware.consumerir': 'Infravermelho',
};

const gigabytes = (bytes: number): string => `${formatNumber(bytes / 1e9, 1)} GB`;

export function deviceFacts(device: Device): Fact[] {
  return [
    ['Modelo', `${device.manufacturer} ${device.model}`],
    ['Android', `${device.android} (API ${device.sdk})`],
    ['Correção de segurança', device.patch],
    ['Versão do sistema', device.build],
    ['Processador', `${device.board}, ${device.cores} núcleos, ${device.abi}`],
    ['Memória', `${gigabytes(device.memoryTotal)}, ${gigabytes(device.memoryFree)} livre`],
    ['Armazenamento', `${gigabytes(device.storageTotal)}, ${gigabytes(device.storageFree)} livre`],
    ['Tela', `${device.widthPixels} x ${device.heightPixels}`],
    ['Densidade real', `${formatNumber(device.xdpi, 1)} x ${formatNumber(device.ydpi, 1)} dpi`],
    ['Modos de tela', device.modes.join(', ')],
    ['HDR', device.hdr ? 'Sim' : 'Não'],
    ...Object.entries(FEATURES).flatMap(([key, name]): Fact[] => {
      const has = device.features[key];

      return has === undefined ? [] : [[name, has ? 'Tem' : 'Não tem']];
    }),
  ];
}
