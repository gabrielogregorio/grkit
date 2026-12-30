import { last } from './core/list.ts';
import { errorMessage } from './core/errors.ts';
import { phone } from './core/native.ts';
import { preferences } from './core/settings.ts';
import { Life, button, format, h, overlays, setWindow, toast, type Tool } from './core/ui.ts';
import { forgetColors } from './core/draw.ts';
import { openReset } from './core/reset.ts';
import { icon } from './core/icons.ts';
import { compassTool } from './tools/compass.ts';
import { levelTool } from './tools/level.ts';
import { rulerTool } from './tools/ruler.ts';
import { mapTool } from './tools/map.ts';
import { lightTool } from './tools/light.ts';
import { metalTool } from './tools/metal.ts';
import { soundTool } from './tools/sound.ts';
import { speedTool } from './tools/speed.ts';
import { windshieldTool } from './tools/windshield.ts';
import { motionTool } from './tools/motion.ts';
import { seismoTool } from './tools/seismo.ts';
import { stepsTool } from './tools/steps.ts';
import { stopwatchTool } from './tools/stopwatch.ts';
import { timerTool } from './tools/timer.ts';
import { countersTool } from './tools/counters.ts';
import { scannerTool } from './tools/scanner.ts';
import { tapsTool } from './tools/taps.ts';
import { nightTool } from './tools/night.ts';
import { torchTool } from './tools/torch.ts';
import { morseTool } from './tools/morse.ts';
import { converterTool } from './tools/converter.ts';
import { checkupTool } from './tools/checkup.ts';
import { screensTool } from './tools/screens.ts';
import { sensorsTool } from './tools/sensors.ts';
import { deviceTool } from './tools/device.ts';

const GROUPS: readonly { readonly name: string; readonly tools: readonly Tool[] }[] = [
  { name: 'Medir', tools: [compassTool, levelTool, rulerTool, mapTool, lightTool, metalTool, soundTool] },
  { name: 'Movimento', tools: [speedTool, windshieldTool, motionTool, seismoTool, stepsTool] },
  {
    name: 'Dia a dia',
    tools: [
      scannerTool,
      tapsTool,
      stopwatchTool,
      timerTool,
      countersTool,
      nightTool,
      torchTool,
      morseTool,
      converterTool,
    ],
  },
  { name: 'Testar o celular', tools: [checkupTool, screensTool, sensorsTool, deviceTool] },
];
const TOOLS = new Map(GROUPS.flatMap(({ tools }) => tools).map((tool) => [tool.id, tool]));
const THEMES = { auto: 'Tema do sistema', light: 'Tema claro', dark: 'Tema escuro' } as const;
const NEXT_THEME = { auto: 'light', light: 'dark', dark: 'auto' } as const;
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const app = h('div', { class: 'app' });
let life = new Life();
/** Where the tool grid was, so coming back does not jump to the top. */
let homeScroll = 0;

function applyTheme(): void {
  const choice = preferences.get('theme');
  const system = systemDark.matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = choice === 'auto' ? system : choice;
  forgetColors();
}

function open(id: string | null): void {
  [...overlays].reverse().forEach((layer) => layer.close());
  life.close();
  life = new Life();
  const tool = id === null ? undefined : TOOLS.get(id);
  const body = h('main', { class: 'body' });
  if (!tool) {
    app.replaceChildren(h('div', { class: 'screen' }, homeBar(), body));
    mountHome(body);
    body.scrollTop = homeScroll;
    body.addEventListener(
      'scroll',
      () => {
        homeScroll = body.scrollTop;
      },
      { passive: true },
    );

    return;
  }
  app.replaceChildren(
    h(
      'div',
      { class: 'screen' },
      h(
        'header',
        { class: 'bar' },
        h('button', { class: 'icon-button', 'aria-label': 'Voltar', onclick: () => open(null) }, icon('back')),
        h('h1', {}, tool.title),
      ),
      body,
    ),
  );
  try {
    tool.mount(body, life);
  } catch (error) {
    console.error(error);
    body.append(h('p', { class: 'warning' }, `Esta ferramenta não abriu: ${errorMessage(error)}`));
  }
}

function homeBar(): HTMLElement {
  return h(
    'header',
    { class: 'bar' },
    h('h1', { class: 'brand' }, 'GRKit'),
    h(
      'button',
      {
        class: 'icon-button',
        'aria-label': 'Trocar tema',
        onclick: () => {
          const next = NEXT_THEME[preferences.get('theme')];
          preferences.set('theme', next);
          applyTheme();
          setWindow({});
          toast(THEMES[next]);
        },
      },
      icon('theme'),
    ),
  );
}

function mountHome(body: HTMLElement): void {
  setWindow({});
  const trip = h('button', { class: 'button primary', hidden: true, onclick: () => open('speed') });
  life.every(1000, () => {
    const current = phone.gpsState().trip;
    trip.hidden = !current;
    trip.textContent = current ? `Viagem gravando: ${format(current.distance / 1000, 2)} km` : '';
  });
  body.append(
    trip,
    ...GROUPS.map(({ name, tools }) =>
      h(
        'section',
        { class: 'group' },
        h('h2', {}, name),
        h(
          'div',
          { class: 'tools' },
          tools.map((tool) => h('button', { onclick: () => open(tool.id) }, icon(tool.icon), tool.title)),
        ),
      ),
    ),
    button('Restaurar padrão', () =>
      openReset(() => {
        applyTheme();
        open(null);
      }),
    ),
  );
}

window.__back = () => {
  const top = last(overlays);
  if (top) {
    top.close();

    return true;
  }
  if (document.querySelector('.brand')) {
    return false;
  }
  open(null);

  return true;
};
window.__open = open;

document.body.append(app);
systemDark.addEventListener('change', applyTheme);
applyTheme();
open(location.hash.slice(1) || null);
