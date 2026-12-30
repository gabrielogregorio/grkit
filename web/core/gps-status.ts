// Says what the GPS is doing right now, so a search never looks frozen.
import type { GpsState } from './answers.ts';
import { fresh } from './gps.ts';
import { ensurePermission, native } from './native.ts';
import { button, format, h } from './ui.ts';

const NEEDED = 4;
const LONG_WAIT = 45;

interface Description {
  readonly stage: 'permission' | 'off' | 'fixed' | 'lost' | 'searching';
  readonly title: string;
  readonly detail: string;
  /** From 0 to 1. */
  readonly progress: number;
  readonly action?: string;
}

function qualityOf(accuracy: number): string {
  if (accuracy <= 8) {
    return 'ótima';
  }

  return accuracy <= 25 ? 'boa' : 'fraca';
}

/** `seconds` is how long this search has been running. */
function describeGps(state: GpsState, seconds: number): Description {
  if (!state.permission) {
    return {
      stage: 'permission',
      title: 'Falta permitir a localização',
      detail: 'Sem ela o GPS não liga.',
      progress: 0,
      action: 'Permitir',
    };
  }
  if (!state.enabled) {
    return {
      stage: 'off',
      title: 'A localização do celular está desligada',
      detail: 'Ligue nos ajustes e volte aqui. A busca começa sozinha.',
      progress: 0,
      action: 'Ligar localização',
    };
  }
  const { fix, satellitesVisible: visible } = state;
  const current = fresh(fix);
  if (current) {
    const used = `${state.satellitesUsed} satélites em uso`;
    if (current.accuracy === null) {
      return { stage: 'fixed', title: 'Posição encontrada', detail: used, progress: 1 };
    }

    return {
      stage: 'fixed',
      title: `Posição encontrada, precisão ${qualityOf(current.accuracy)}`,
      detail: `± ${format(current.accuracy)} m, ${used}`,
      progress: 1,
    };
  }
  const strong = Math.min(visible, state.satellitesStrong);
  if (fix) {
    return {
      stage: 'lost',
      title: `Sinal perdido há ${format(fix.ageMs / 1000)} s`,
      detail: `${visible} satélites à vista, ${strong} com sinal bom. Tentando de novo.`,
      progress: Math.min(0.9, strong / NEEDED),
    };
  }
  const time = `Buscando há ${seconds} s`;
  const help = seconds >= LONG_WAIT ? ' Dentro de casa pode nunca chegar: vá para a janela ou para fora.' : '';
  if (visible === 0) {
    return {
      stage: 'searching',
      title: 'Procurando satélites',
      detail: `${time}, nenhum ouvido ainda.${help}`,
      progress: 0.05,
    };
  }

  return {
    stage: 'searching',
    title: strong >= NEEDED ? 'Quase lá, calculando a posição' : 'Captando satélites',
    detail: `${time}: ${visible} à vista, ${strong} com sinal bom de ${NEEDED} necessários.${help}`,
    progress: Math.min(0.9, 0.1 + (0.8 * strong) / NEEDED),
  };
}

async function askLocation(): Promise<void> {
  if (await ensurePermission('ACCESS_FINE_LOCATION')) {
    native.gpsWanted(true);
  } else {
    native.openAppSettings();
  }
}

/** Status card. Update it about twice a second; with hideWhenFixed it leaves the screen once there is a position. */
export function gpsStatus({ hideWhenFixed = false } = {}): {
  readonly element: HTMLElement;
  readonly update: (state: GpsState) => void;
} {
  const title = h('b');
  const detail = h('span');
  const bar = h('i');
  let since = Date.now();
  let shown: Description | null = null;
  const action = button(
    '',
    () => {
      if (shown?.stage === 'permission') {
        void askLocation();
      } else {
        native.openLocationSettings();
      }
    },
    'primary',
  );
  const element = h(
    'div',
    { class: 'gps-status', role: 'status' },
    title,
    h('div', { class: 'meter' }, bar),
    detail,
    action,
  );

  return {
    element,
    update: (state) => {
      if (!state.permission || !state.enabled || fresh(state.fix)) {
        since = Date.now();
      }
      shown = describeGps(state, Math.floor((Date.now() - since) / 1000));
      title.textContent = shown.title;
      detail.textContent = shown.detail;
      bar.style.width = `${shown.progress * 100}%`;
      action.hidden = !shown.action;
      action.textContent = shown.action ?? '';
      element.dataset.stage = shown.stage;
      element.hidden = hideWhenFixed && shown.stage === 'fixed';
    },
  };
}
