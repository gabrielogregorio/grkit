// Back to factory: settings alone, calibrations alone, or everything.
import { native, phone } from './native.ts';
import { isQuakeData, preferences, type SettingKey } from './settings.ts';
import { button, confirm, h, sheet, toast } from './ui.ts';

const CALIBRATIONS: readonly string[] = ['levelOffsets', 'rulerScale', 'soundCorrection'] satisfies SettingKey[];
const RECORDS: readonly string[] = [
  'checkup',
  'codes',
  'counters',
  'stepSession',
  'stopwatch',
  'timers',
  'lastPlace',
  'heightCm',
  'quakes',
  'morseLog',
] satisfies SettingKey[];

function clearSettings(): void {
  preferences.remove((key) => !CALIBRATIONS.includes(key) && !RECORDS.includes(key) && !isQuakeData(key));
  native.gpsLimit(0);
  native.nightEnable(false);
  native.nightConfigure('{}');
  native.tapShow(false);
  native.tapConfigure('{}');
}

function clearEverything(): void {
  if (phone.gpsState().trip) {
    native.tripStop();
  }
  preferences.get('timers').forEach((timer) => native.timerCancel(timer.id));
  phone.trips().forEach((trip) => native.tripDelete(trip.id));
  clearSettings();
  preferences.remove(() => true);
}

export function openReset(onDone: () => void): void {
  sheet('Restaurar padrão', (close) => {
    const choice = (label: string, title: string, message: string, action: () => void): HTMLElement =>
      button(label, () =>
        confirm(title, message, 'Restaurar', () => {
          action();
          close();
          onDone();
          toast('Restaurado.');
        }),
      );

    return [
      h('p', { class: 'note' }, 'As permissões do Android não mudam.'),
      choice(
        'Só os ajustes',
        'Voltar os ajustes?',
        'Tema, unidades, alertas, autoclicker e luz noturna voltam ao padrão. Calibrações, históricos, contadores e viagens ficam.',
        clearSettings,
      ),
      choice(
        'Só as calibrações',
        'Apagar as calibrações?',
        'Nível, régua e decibelímetro voltam ao padrão de fábrica.',
        () => preferences.remove((key) => CALIBRATIONS.includes(key)),
      ),
      choice(
        'Tudo, como recém-instalado',
        'Apagar tudo?',
        'Apaga também contadores, timers, viagens, tremores, códigos lidos e check-up. Não dá para desfazer.',
        clearEverything,
      ),
      button('Cancelar', close, 'primary'),
    ];
  });
}
