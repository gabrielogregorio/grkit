import { gpsStatus } from '../core/gps-status.ts';
import type { GpsState } from '../core/answers.ts';
import { SENSOR, ensurePermission, native, phone } from '../core/native.ts';
import { preferences, type Settings } from '../core/settings.ts';
import { Life, button, format, h, overlay, segmented, setWindow, toast, toggle, type Tool } from '../core/ui.ts';
import { SPEED_SCALES, currentSpeed, windshieldBrightness } from '../core/gps.ts';
import { Smoother, cardinal } from '../core/math.ts';
import { at } from '../core/vectors.ts';

const COLORS: Readonly<Record<Settings['windshieldColor'], string>> = {
  green: '#5CFF9D',
  cyan: '#5CEBFF',
  amber: '#FFC24A',
  white: '#FFFFFF',
  red: '#FF4B3A',
};
const COLOR_NAMES = [
  ['green', 'Verde'],
  ['cyan', 'Ciano'],
  ['amber', 'Âmbar'],
  ['white', 'Branco'],
  ['red', 'Vermelho'],
] as const;
const LIGHTS = [
  ['auto', 'Brilho automático'],
  ['max', 'Máximo'],
  ['night', 'Noite'],
] as const;
const NIGHT_LEVEL = windshieldBrightness(0);
const HOT_CELSIUS = 43;
const CONTROLS_MS = 5000;
// The picture walks a few pixels so the same AMOLED pixels are not lit for the whole trip.
const DRIFT = [
  [0, 0],
  [6, 3],
  [10, -2],
  [4, -6],
  [-4, -5],
  [-10, 1],
  [-6, 6],
];
const DRIFT_MS = 40000;
const BRIGHTNESS_MS = 500;

interface Options {
  color: Settings['windshieldColor'];
  light: Settings['windshieldLight'];
  details: boolean;
  hot: boolean;
}
interface Display {
  readonly element: HTMLElement;
  readonly stage: HTMLElement;
  readonly update: (state: GpsState, options: Options) => void;
}

function detailsOf({ fix, trip, permission, enabled }: GpsState, current: number | null, options: Options): string[] {
  const parts: string[] = [];
  if (current === null) {
    parts.push(permission && enabled ? 'sem sinal de GPS' : 'localização desligada');
  } else if (options.details) {
    if (current > 0 && typeof fix?.bearing === 'number') {
      parts.push(cardinal(fix.bearing));
    }
    parts.push(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    if (trip) {
      const { longMeters, longName } = SPEED_SCALES[preferences.get('speedUnit')];
      parts.push(`${format(trip.distance / longMeters, 1)} ${longName}`);
    }
  }
  if (options.hot) {
    parts.push('celular quente');
  }

  return parts;
}

function display(): Display {
  const speed = h('b', {}, '--');
  const unit = h('span', {});
  const sign = h('span', { class: 'sign' });
  const details = h('div', { class: 'details' });
  const stage = h(
    'div',
    { class: 'stage' },
    h('div', { class: 'main' }, speed, h('div', { class: 'side' }, sign, unit)),
    details,
  );
  const element = h('div', { class: 'windshield' }, stage);

  return {
    element,
    stage,
    update(state, options) {
      const { name, factor } = SPEED_SCALES[preferences.get('speedUnit')];
      const limit = preferences.get('speedLimit');
      const current = currentSpeed(state.fix);
      const over = limit > 0 && current !== null && current * factor > limit;
      element.style.color = COLORS[options.color];
      element.classList.toggle('over', over);
      speed.textContent = current === null ? '--' : format(current * factor);
      unit.textContent = name;
      sign.textContent = String(limit);
      sign.hidden = limit === 0;
      details.replaceChildren(...detailsOf(state, current, options).map((part) => h('span', {}, part)));
    },
  };
}

export const windshieldTool: Tool = {
  id: 'windshield',
  title: 'Para-brisa',
  icon: 'windshield',
  mount(root, life) {
    setWindow({ keepOn: true });
    const options: Options = {
      color: preferences.get('windshieldColor'),
      light: preferences.get('windshieldLight'),
      details: preferences.get('windshieldDetails'),
      hot: false,
    };
    let state = phone.gpsState();
    let running: Display | null = null;
    let lux: number | null = null;
    const preview = display();
    const paint = (): void => preview.update(state, options);
    const status = gpsStatus({ hideWhenFixed: true });

    const start = async (): Promise<void> => {
      if (!(await ensurePermission('ACCESS_FINE_LOCATION'))) {
        toast('Sem localização não dá para medir velocidade.');

        return;
      }
      if (life.open && !running) {
        native.gpsWanted(true);
        run();
      }
    };

    function run(): void {
      let mirrored = preferences.get('windshieldMirror');
      let turned = preferences.get('windshieldTurned');
      let applied = -1;
      let drift = 0;
      let hideTimer: ReturnType<typeof setTimeout> | undefined;
      const view = display();
      const smoother = new Smoother(3);
      const place = (): void => {
        const [x = 0, y = 0] = DRIFT[drift % DRIFT.length] ?? [];
        view.stage.style.transform = `translate(${x}px, ${y}px) rotate(${turned ? 180 : 0}deg) scaleY(${mirrored ? -1 : 1})`;
      };
      const wantedLight = (): number => {
        if (options.light === 'night') {
          return NIGHT_LEVEL;
        }
        if (options.light === 'max' || lux === null) {
          return 1;
        }

        return at(smoother.add([windshieldBrightness(lux)], performance.now() / 1000), 0);
      };
      const dim = (): void => {
        const wanted = wantedLight();
        if (Math.abs(wanted - applied) > 0.02) {
          applied = wanted;
          native.brightness(wanted);
        }
      };
      const controls = h(
        'div',
        { class: 'controls' },
        button('Espelhar', () => {
          mirrored = !mirrored;
          preferences.set('windshieldMirror', mirrored);
          place();
        }),
        button('Girar', () => {
          turned = !turned;
          preferences.set('windshieldTurned', turned);
          place();
        }),
        button('Sair', () => close(), 'primary'),
      );
      const showControls = (): void => {
        controls.hidden = false;
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
          controls.hidden = true;
        }, CONTROLS_MS);
      };
      const screen = h('div', { class: 'full', onclick: showControls }, view.element, controls);
      const drive = new Life();
      const close = overlay(screen, () => {
        drive.close();
        clearTimeout(hideTimer);
        running = null;
        native.brightness(-1);
        setWindow({ keepOn: true });
      });
      running = view;
      // The orientation is locked: lying flat, the sensor would flip the picture on a bump or a brake.
      setWindow({ orientation: 'landscape-locked', immersive: true, keepOn: true });
      drive.every(BRIGHTNESS_MS, dim);
      drive.every(DRIFT_MS, () => {
        place();
        drift += 1;
      });
      view.update(state, options);
      showControls();
    }

    life.sensor(SENSOR.light, 5, ([value = 0]) => {
      lux = value;
    });
    life.every(250, () => {
      state = phone.gpsState();
      (running ?? preview).update(state, options);
      status.update(state);
    });
    life.every(15000, () => {
      options.hot = (phone.battery().temperature ?? 0) >= HOT_CELSIUS;
    });
    life.onClose(() => native.gpsWanted(false));
    if (native.hasPermission('ACCESS_FINE_LOCATION')) {
      native.gpsWanted(true);
    }
    native.gpsLimit(preferences.get('speedLimit') / SPEED_SCALES[preferences.get('speedUnit')].factor);

    root.append(
      status.element,
      h('div', { class: 'windshield-preview' }, preview.element),
      button('Começar', () => void start(), 'primary'),
      segmented(COLOR_NAMES, options.color, (color) => {
        options.color = color;
        preferences.set('windshieldColor', color);
        paint();
      }),
      segmented(LIGHTS, options.light, (light) => {
        options.light = light;
        preferences.set('windshieldLight', light);
      }),
      toggle('Mostrar direção, hora e km', options.details, (on) => {
        options.details = on;
        preferences.set('windshieldDetails', on);
        paint();
      }),
      button('Mudar limite e unidade', () => window.__open('speed')),
      h(
        'p',
        { class: 'note' },
        'Com o carro parado, deite o celular no painel, tela para cima, encostado no vidro, sobre algo que não escorregue. Se o número sair de cabeça para baixo, toque na tela e use Girar. Se sair ao contrário, use Espelhar.',
      ),
      h(
        'p',
        { class: 'note' },
        'De noite reflete bem no vidro puro. Com sol forte some: uma película HUD no vidro ajuda e também tira a imagem dupla. Não deixe o celular no painel ao sol, ele esquenta e baixa o brilho sozinho.',
      ),
    );
  },
};
