// Says what the GPS is doing right now, so a search never looks frozen.
import { ensurePermission, native } from './native.js';
import { button, format, h } from './ui.js';
import { STALE_MS } from './gps.js';

const NEEDED = 4;
const LONG_WAIT = 45;

/** Pure description of the state. `seconds` is how long this search has been running. */
export function describeGps(state, seconds) {
  const visible = state.satellitesVisible || 0;
  const strong = Math.min(visible, state.satellitesStrong || 0);
  if (!state.permission) {
    return { stage: 'permission', title: 'Falta permitir a localização', detail: 'Sem ela o GPS não liga.', progress: 0, action: 'Permitir' };
  }
  if (!state.enabled) {
    return { stage: 'off', title: 'A localização do celular está desligada', detail: 'Ligue nos ajustes e volte aqui. A busca começa sozinha.', progress: 0, action: 'Ligar localização' };
  }
  if (state.fix && state.fix.ageMs <= STALE_MS) {
    const { accuracy } = state.fix;
    const quality = accuracy === null ? '' : accuracy <= 8 ? 'ótima' : accuracy <= 25 ? 'boa' : 'fraca';

    return { stage: 'fixed', title: `Posição encontrada${quality ? `, precisão ${quality}` : ''}`, detail: `${accuracy === null ? '' : `± ${format(accuracy)} m, `}${state.satellitesUsed || 0} satélites em uso`, progress: 1 };
  }
  const time = `Buscando há ${seconds} s`;
  if (state.fix) {
    return { stage: 'lost', title: `Sinal perdido há ${format(state.fix.ageMs / 1000)} s`, detail: `${visible} satélites à vista, ${strong} com sinal bom. Tentando de novo.`, progress: Math.min(0.9, strong / NEEDED) };
  }
  const help = seconds >= LONG_WAIT ? ' Dentro de casa pode nunca chegar: vá para a janela ou para fora.' : '';
  if (visible === 0) {
    return { stage: 'searching', title: 'Procurando satélites', detail: `${time}, nenhum ouvido ainda.${help}`, progress: 0.05 };
  }

  return {
    stage: 'searching', title: strong >= NEEDED ? 'Quase lá, calculando a posição' : 'Captando satélites',
    detail: `${time}: ${visible} à vista, ${strong} com sinal bom de ${NEEDED} necessários.${help}`, progress: Math.min(0.9, 0.1 + (0.8 * strong) / NEEDED),
  };
}

/** Status card. Call update(state) about twice a second; with hideWhenFixed it leaves the screen once there is a position. */
export function gpsStatus({ hideWhenFixed = false } = {}) {
  const title = h('b', {});
  const detail = h('span', {});
  const bar = h('i', {});
  const action = button('', () => {
    if (action.dataset.stage === 'permission') {
      ensurePermission('ACCESS_FINE_LOCATION').then((granted) => (granted ? native.gpsWanted(true) : native.openAppSettings()));
    } else {
      native.openLocationSettings();
    }
  }, 'primary');
  const element = h('div', { class: 'gps-status', role: 'status' }, title, h('div', { class: 'meter' }, bar), detail, action);
  let since = Date.now();
  let previous = '';

  return { element, update(state) {
    const waiting = state.permission && state.enabled;
    if (!waiting || (state.fix && state.fix.ageMs <= STALE_MS)) {
      since = Date.now();
    }
    const now = describeGps(state, Math.floor((Date.now() - since) / 1000));
    const text = JSON.stringify(now);
    if (text !== previous) {
      previous = text;
      title.textContent = now.title;
      detail.textContent = now.detail;
      bar.style.width = `${now.progress * 100}%`;
      action.hidden = !now.action;
      action.textContent = now.action || '';
      action.dataset.stage = now.stage;
      element.dataset.stage = now.stage;
      element.hidden = hideWhenFixed && now.stage === 'fixed';
    }
  } };
}
