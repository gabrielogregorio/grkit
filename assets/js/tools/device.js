import { device, native } from '../core/native.js';
import { button, format, h, setWindow, toast } from '../core/ui.js';
import { Chart } from '../core/draw.js';

const BATTERY_STATUS = { 2: 'Carregando', 3: 'Descarregando', 4: 'Não carrega', 5: 'Cheia' };
const BATTERY_HEALTH = { 2: 'Boa', 3: 'Superaquecida', 4: 'Morta', 5: 'Sobretensão', 6: 'Falha', 7: 'Fria' };
const PLUGS = { 0: 'Fora da tomada', 1: 'Tomada', 2: 'USB', 4: 'Sem fio' };
const FEATURES = { 'android.hardware.nfc': 'NFC', 'android.hardware.bluetooth_le': 'Bluetooth LE', 'android.hardware.wifi': 'Wi-Fi', 'android.hardware.fingerprint': 'Leitor de digital', 'android.hardware.camera.flash': 'Flash', 'android.hardware.location.gps': 'GPS', 'android.hardware.telephony': 'Telefonia', 'android.hardware.consumerir': 'Infravermelho (controle remoto)' };
const gigabytes = (bytes) => `${format(bytes / 1e9, 1)} GB`;

/** Vendors disagree on the unit of CURRENT_NOW; a phone never draws 10 A, so small readings are milliamps. */
export function milliamps(raw) {
  return Math.abs(raw) > 10000 ? raw / 1000 : raw;
}

export default {
  id: 'device', title: 'Aparelho e bateria', icon: 'device',
  mount(root, life) {
    setWindow({ keepOn: true });
    const chart = new Chart(['accent'], { seconds: 60, minimumSpan: 100, digits: 0 });
    const batteryList = h('div', { class: 'list' });
    const row = ([label, value]) => h('div', {}, h('span', { class: 'name' }, label), h('span', { class: 'value' }, value));
    const batteryRows = () => {
      const battery = JSON.parse(native.battery());
      const current = milliamps(battery.current);
      chart.add(performance.now() / 1000, [current]);

      return [['Carga', `${format(battery.level)}%`], ['Estado', BATTERY_STATUS[battery.status] || '-'], ['Energia', PLUGS[battery.plugged] || '-'], ['Corrente', `${format(current)} mA`], ['Potência', `${format(Math.abs(current / 1000) * battery.voltage, 2)} W`],
        ['Tensão', `${format(battery.voltage, 2)} V`], ['Temperatura', `${format(battery.temperature, 1)} °C`], ['Saúde informada', BATTERY_HEALTH[battery.health] || '-'],
        ['Capacidade cheia estimada', battery.charge > 0 && battery.level > 20 ? `${format(battery.charge / 1000 / (battery.level / 100))} mAh` : '-']];
    };
    const facts = [['Modelo', `${device.manufacturer} ${device.model}`], ['Android', `${device.android} (API ${device.sdk})`], ['Correção de segurança', device.patch], ['Versão do sistema', device.build], ['Processador', `${device.board}, ${device.cores} núcleos, ${device.abi}`],
      ['Memória', `${gigabytes(device.memoryTotal)}, ${gigabytes(device.memoryFree)} livre`], ['Armazenamento', `${gigabytes(device.storageTotal)}, ${gigabytes(device.storageFree)} livre`],
      ['Tela', `${device.widthPixels} x ${device.heightPixels}`], ['Densidade real', `${format(device.xdpi, 1)} x ${format(device.ydpi, 1)} dpi`], ['Modos de tela', device.modes.join(', ')], ['HDR', device.hdr ? 'Sim' : 'Não'],
      ...Object.entries(FEATURES).filter(([key]) => key in device.features).map(([key, label]) => [label, device.features[key] ? 'Tem' : 'Não tem'])];
    life.every(1000, () => { batteryList.replaceChildren(...batteryRows().map(row)); chart.draw(); });
    root.append(h('p', { class: 'note' }, 'Corrente da bateria no último minuto. Troque de cabo ou carregador e compare.'), chart.canvas, batteryList, h('h2', {}, 'Aparelho'), h('div', { class: 'list' }, facts.map(row)),
      button('Exportar ficha', () => toast(native.export('grkit-aparelho.txt', 'text/plain', [...facts, ...batteryRows()].map((fact) => fact.join(': ')).join('\n')) ? 'Salvo em Downloads/GRKit' : 'Não consegui salvar.')));
  },
};
