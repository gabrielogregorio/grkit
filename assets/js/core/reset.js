// Back to factory: settings alone, calibrations alone, or everything.
import { native } from './native.js';
import { button, confirm, h, preferences, sheet, toast } from './ui.js';

const CALIBRATIONS = ['levelOffsets', 'rulerScale', 'soundCorrection'];
const RECORDS = ['checkup', 'codes', 'counters', 'stepSession', 'stopwatch', 'timers', 'lastPlace', 'heightCm', 'quakes', 'morseLog'];
const isRecord = (key) => RECORDS.includes(key) || key.startsWith('quakeData');

function clearSettings() {
  preferences.remove((key) => !CALIBRATIONS.includes(key) && !isRecord(key));
  native.gpsLimit(0);
  native.nightEnable(false);
  native.nightConfigure('{}');
  native.tapShow(false);
  native.tapConfigure('{}');
}

function clearEverything() {
  preferences.get('timers', []).forEach((timer) => native.timerCancel(timer.id));
  JSON.parse(native.tripList()).forEach((trip) => native.tripDelete(trip.id));
  clearSettings();
  preferences.remove(() => true);
}

export function openReset(onDone) {
  sheet('Restaurar padrão', (close) => {
    const choice = (label, title, message, action) => button(label, () => confirm(title, message, 'Restaurar', () => {
      action();
      close();
      onDone();
      toast('Restaurado.');
    }));

    return [
      h('p', { class: 'note' }, 'As permissões do Android não mudam.'),
      choice('Só os ajustes', 'Voltar os ajustes?', 'Tema, unidades, alertas, autoclicker e luz noturna voltam ao padrão. Calibrações, históricos, contadores e viagens ficam.', clearSettings),
      choice('Só as calibrações', 'Apagar as calibrações?', 'Nível, régua e decibelímetro voltam ao padrão de fábrica.', () => preferences.remove((key) => CALIBRATIONS.includes(key))),
      choice('Tudo, como recém-instalado', 'Apagar tudo?', 'Apaga também contadores, timers, viagens, tremores, códigos lidos e check-up. Não dá para desfazer.', () => {
        if (JSON.parse(native.gpsState(false)).trip) {
          native.tripStop();
        }
        clearEverything();
      }),
      button('Cancelar', close, 'primary'),
    ];
  });
}
