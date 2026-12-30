import { native } from './core/native.js';
import { Life, button, format, h, isDark, overlays, preferences, setWindow, toast } from './core/ui.js';
import { forgetColors } from './core/draw.js';
import { openReset } from './core/reset.js';
import { icon } from './core/icons.js';
import compass from './tools/compass.js';
import level from './tools/level.js';
import ruler from './tools/ruler.js';
import map from './tools/map.js';
import light from './tools/light.js';
import metal from './tools/metal.js';
import sound from './tools/sound.js';
import speed from './tools/speed.js';
import windshield from './tools/windshield.js';
import motion from './tools/motion.js';
import seismo from './tools/seismo.js';
import steps from './tools/steps.js';
import stopwatch from './tools/stopwatch.js';
import timer from './tools/timer.js';
import counters from './tools/counters.js';
import scanner from './tools/scanner.js';
import taps from './tools/taps.js';
import night from './tools/night.js';
import torch from './tools/torch.js';
import morse from './tools/morse.js';
import converter from './tools/converter.js';
import checkup from './tools/checkup.js';
import screens from './tools/screens.js';
import sensors from './tools/sensors.js';
import device from './tools/device.js';

const GROUPS = [
  ['Medir', [compass, level, ruler, map, light, metal, sound]],
  ['Movimento', [speed, windshield, motion, seismo, steps]],
  ['Dia a dia', [scanner, taps, stopwatch, timer, counters, night, torch, morse, converter]],
  ['Testar o celular', [checkup, screens, sensors, device]],
];
const TOOLS = new Map(GROUPS.flatMap(([, tools]) => tools).map((tool) => [tool.id, tool]));
const THEMES = { auto: 'Tema do sistema', light: 'Tema claro', dark: 'Tema escuro' };
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const app = document.getElementById('app');
let life = null;
/** Where the tool grid was, so coming back does not jump to the top. */
let homeScroll = 0;

function applyTheme() {
  const choice = preferences.get('theme', 'auto');
  document.documentElement.dataset.theme = choice === 'auto' ? (systemDark.matches ? 'dark' : 'light') : choice;
  forgetColors();
}

function open(id) {
  [...overlays].reverse().forEach((layer) => layer.close());
  life?.close();
  life = new Life();
  const tool = TOOLS.get(id);
  const body = h('main', { class: 'body' });
  if (!tool) {
    app.replaceChildren(h('div', { class: 'screen' }, homeBar(), body));
    mountHome(body);
    body.scrollTop = homeScroll;
    body.addEventListener('scroll', () => { homeScroll = body.scrollTop; }, { passive: true });
    return;
  }
  app.replaceChildren(h('div', { class: 'screen' }, h('header', { class: 'bar' }, h('button', { class: 'icon-button', 'aria-label': 'Voltar', onclick: () => open(null) }, icon('back')), h('h1', {}, tool.title)), body));
  try {
    tool.mount(body, life);
  } catch (error) {
    console.error(error);
    body.append(h('p', { class: 'warning' }, `Esta ferramenta não abriu: ${error.message}`));
  }
}

function homeBar() {
  return h('header', { class: 'bar' }, h('h1', { class: 'brand' }, 'GRKit'), h('button', { class: 'icon-button', 'aria-label': 'Trocar tema', onclick: () => {
    const names = Object.keys(THEMES);
    const next = names[(names.indexOf(preferences.get('theme', 'auto')) + 1) % names.length];
    preferences.set('theme', next);
    applyTheme();
    setWindow({});
    toast(THEMES[next]);
  } }, icon('theme')));
}

function mountHome(body) {
  setWindow({});
  const trip = h('button', { class: 'button primary', hidden: true, onclick: () => open('speed') });
  life.every(1000, () => {
    const state = JSON.parse(native.gpsState(false));
    trip.hidden = !state.trip;
    if (state.trip) {
      trip.textContent = `Viagem gravando: ${format(state.trip.distance / 1000, 2)} km`;
    }
  });
  body.append(trip,
    ...GROUPS.map(([name, tools]) => h('section', { class: 'group' }, h('h2', {}, name),
      h('div', { class: 'tools' }, tools.map((tool) => h('button', { onclick: () => open(tool.id) }, icon(tool.icon), tool.title))))),
    button('Restaurar padrão', () => openReset(() => { applyTheme(); open(null); })));
}

window.__back = () => {
  if (overlays.length > 0) {
    overlays[overlays.length - 1].close();

    return true;
  }
  if (document.querySelector('.brand')) {
    return false;
  }
  open(null);

  return true;
};
window.__open = open;

systemDark.addEventListener('change', applyTheme);
applyTheme();
open(location.hash.slice(1) || null);
