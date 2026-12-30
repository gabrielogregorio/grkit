import type { Battery } from '../core/answers.ts';
import { device, phone } from '../core/native.ts';
import { button, format, h, saveText, setWindow, type Tool } from '../core/ui.ts';
import { Chart } from '../core/draw.ts';

type Codes = Readonly<Record<number, string>>;
const nameOf = (names: Codes, code: number | null): string => (code === null ? '-' : (names[code] ?? '-'));

const BATTERY_STATUS: Codes = { 2: 'Carregando', 3: 'Descarregando', 4: 'Não carrega', 5: 'Cheia' };
const BATTERY_HEALTH: Codes = { 2: 'Boa', 3: 'Superaquecida', 4: 'Morta', 5: 'Sobretensão', 6: 'Falha', 7: 'Fria' };
const PLUGS: Codes = { 0: 'Fora da tomada', 1: 'Tomada', 2: 'USB', 4: 'Sem fio' };
const FEATURES: Readonly<Record<string, string>> = {
  'android.hardware.nfc': 'NFC',
  'android.hardware.bluetooth_le': 'Bluetooth LE',
  'android.hardware.wifi': 'Wi-Fi',
  'android.hardware.fingerprint': 'Leitor de digital',
  'android.hardware.camera.flash': 'Flash',
  'android.hardware.location.gps': 'GPS',
  'android.hardware.telephony': 'Telefonia',
  'android.hardware.consumerir': 'Infravermelho (controle remoto)',
};
const gigabytes = (bytes: number): string => `${format(bytes / 1e9, 1)} GB`;

type Fact = readonly [label: string, value: string];

const IMPOSSIBLE_MILLIAMPS = 10000;

/** Vendors disagree on the unit of CURRENT_NOW; a phone never draws 10 A, so small readings are milliamps. */
export function milliamps(raw: number): number {
  return Math.abs(raw) > IMPOSSIBLE_MILLIAMPS ? raw / 1000 : raw;
}

function fullCapacity({ charge, level }: Battery): string {
  return charge > 0 && level !== null && level > 20 ? `${format(charge / 1000 / (level / 100))} mAh` : '-';
}

export const deviceTool: Tool = {
  id: 'device',
  title: 'Aparelho e bateria',
  icon: 'device',
  mount(root, life) {
    setWindow({ keepOn: true });
    const chart = new Chart(['accent'], { seconds: 60, minimumSpan: 100, digits: 0 });
    const batteryList = h('div', { class: 'list' });
    const row = ([label, value]: Fact): HTMLElement =>
      h('div', {}, h('span', { class: 'name' }, label), h('span', { class: 'value' }, value));
    const batteryRows = (): Fact[] => {
      const battery = phone.battery();
      const current = milliamps(battery.current);
      chart.add(performance.now() / 1000, [current]);

      return [
        ['Carga', `${format(battery.level)}%`],
        ['Estado', nameOf(BATTERY_STATUS, battery.status)],
        ['Energia', nameOf(PLUGS, battery.plugged)],
        ['Corrente', `${format(current)} mA`],
        ['Potência', `${format(battery.voltage === null ? null : Math.abs(current / 1000) * battery.voltage, 2)} W`],
        ['Tensão', `${format(battery.voltage, 2)} V`],
        ['Temperatura', `${format(battery.temperature, 1)} °C`],
        ['Saúde informada', nameOf(BATTERY_HEALTH, battery.health)],
        ['Capacidade cheia estimada', fullCapacity(battery)],
      ];
    };
    const facts: Fact[] = [
      ['Modelo', `${device.manufacturer} ${device.model}`],
      ['Android', `${device.android} (API ${device.sdk})`],
      ['Correção de segurança', device.patch],
      ['Versão do sistema', device.build],
      ['Processador', `${device.board}, ${device.cores} núcleos, ${device.abi}`],
      ['Memória', `${gigabytes(device.memoryTotal)}, ${gigabytes(device.memoryFree)} livre`],
      ['Armazenamento', `${gigabytes(device.storageTotal)}, ${gigabytes(device.storageFree)} livre`],
      ['Tela', `${device.widthPixels} x ${device.heightPixels}`],
      ['Densidade real', `${format(device.xdpi, 1)} x ${format(device.ydpi, 1)} dpi`],
      ['Modos de tela', device.modes.join(', ')],
      ['HDR', device.hdr ? 'Sim' : 'Não'],
      ...Object.entries(FEATURES)
        .filter(([key]) => key in device.features)
        .map(([key, label]): Fact => [label, device.features[key] ? 'Tem' : 'Não tem']),
    ];
    life.every(1000, () => {
      batteryList.replaceChildren(...batteryRows().map(row));
      chart.draw();
    });
    root.append(
      h('p', { class: 'note' }, 'Corrente da bateria no último minuto. Troque de cabo ou carregador e compare.'),
      chart.canvas,
      batteryList,
      h('h2', {}, 'Aparelho'),
      h('div', { class: 'list' }, facts.map(row)),
      button('Exportar ficha', () =>
        saveText(
          'grkit-aparelho.txt',
          'text/plain',
          [...facts, ...batteryRows()].map((fact) => fact.join(': ')).join('\n'),
        ),
      ),
    );
  },
};
