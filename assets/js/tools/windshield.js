import { gpsStatus } from '../core/gps-status.js';
import { SENSOR, ensurePermission, native } from '../core/native.js';
import { button, format, h, overlay, preferences, segmented, setWindow, toast, toggle } from '../core/ui.js';
import { UNITS, currentSpeed, windshieldBrightness } from '../core/gps.js';
import { Smoother, cardinal } from '../core/math.js';

const COLORS = [['green', 'Verde', '#5CFF9D'], ['cyan', 'Ciano', '#5CEBFF'], ['amber', 'Âmbar', '#FFC24A'], ['white', 'Branco', '#FFFFFF'], ['red', 'Vermelho', '#FF4B3A']];
const NIGHT_LEVEL = windshieldBrightness(0);
const HOT_CELSIUS = 43;
const CONTROLS_MS = 5000;
// The picture walks a few pixels so the same AMOLED pixels are not lit for the whole trip.
const DRIFT = [[0, 0], [6, 3], [10, -2], [4, -6], [-4, -5], [-10, 1], [-6, 6]];
const DRIFT_MS = 40000;

function display() {
  const speed = h('b', {}, '--');
  const unit = h('span', {});
  const sign = h('span', { class: 'sign' });
  const details = h('div', { class: 'details' });
  const stage = h('div', { class: 'stage' }, h('div', { class: 'main' }, speed, h('div', { class: 'side' }, sign, unit)), details);
  const element = h('div', { class: 'windshield' }, stage);

  return {
    element, stage,
    update(state, options) {
      const [name, factor, longMeters, longName] = UNITS[preferences.get('speedUnit', 'kmh')];
      const limit = preferences.get('speedLimit', 0);
      const current = currentSpeed(state);
      const { fix, trip } = state;
      const over = limit > 0 && current !== null && current * factor > limit;
      element.style.color = COLORS.find(([key]) => key === options.color)[2];
      element.classList.toggle('over', over);
      speed.textContent = current === null ? '--' : format(current * factor);
      unit.textContent = name;
      sign.textContent = limit || '';
      sign.hidden = !limit;
      const parts = [];
      if (current === null) {
        parts.push(state.permission && state.enabled ? 'sem sinal de GPS' : 'localização desligada');
      } else if (options.details) {
        if (current > 0 && fix.bearing !== null) {
          parts.push(cardinal(fix.bearing));
        }
        parts.push(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
        if (trip) {
          parts.push(`${format(trip.distance / longMeters, 1)} ${longName}`);
        }
      }
      if (options.hot) {
        parts.push('celular quente');
      }
      details.replaceChildren(...parts.map((part) => h('span', {}, part)));
    },
  };
}

export default {
  id: 'windshield', title: 'Para-brisa', icon: 'windshield',
  mount(root, life) {
    setWindow({ keepOn: true });
    const options = { color: preferences.get('windshieldColor', 'green'), light: preferences.get('windshieldLight', 'auto'), details: preferences.get('windshieldDetails', true), hot: false };
    const save = (key, name) => (value) => { options[key] = value; preferences.set(name, value); preview.update(state, options); };
    let state = {};
    let running = null;
    let lux = null;
    const preview = display();
    const status = gpsStatus({ hideWhenFixed: true });

    const start = async () => {
      if (!(await ensurePermission('ACCESS_FINE_LOCATION'))) {
        toast('Sem localização não dá para medir velocidade.');
        return;
      }
      if (life.open && !running) {
        native.gpsWanted(true);
        run();
      }
    };

    function run() {
      let mirrored = preferences.get('windshieldMirror', true);
      let turned = preferences.get('windshieldTurned', false);
      let applied = -1;
      let drift = 0;
      let hideTimer = 0;
      const view = display();
      const smoother = new Smoother(3);
      const place = () => {
        const [x, y] = DRIFT[drift % DRIFT.length];
        view.stage.style.transform = `translate(${x}px, ${y}px) rotate(${turned ? 180 : 0}deg) scaleY(${mirrored ? -1 : 1})`;
      };
      const dim = () => {
        const wanted = options.light === 'max' || (options.light === 'auto' && lux === null) ? 1
          : options.light === 'night' ? NIGHT_LEVEL : smoother.add([windshieldBrightness(lux)], performance.now() / 1000)[0];
        if (Math.abs(wanted - applied) > 0.02) {
          applied = wanted;
          native.brightness(wanted);
        }
      };
      const controls = h('div', { class: 'controls' },
        button('Espelhar', () => { mirrored = !mirrored; preferences.set('windshieldMirror', mirrored); place(); }),
        button('Girar', () => { turned = !turned; preferences.set('windshieldTurned', turned); place(); }),
        button('Sair', () => close(), 'primary'));
      const showControls = () => {
        controls.hidden = false;
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => { controls.hidden = true; }, CONTROLS_MS);
      };
      const screen = h('div', { class: 'full', onclick: showControls }, view.element, controls);
      const timers = [setInterval(dim, 500), setInterval(() => { drift += 1; place(); }, DRIFT_MS)];
      const close = overlay(screen, () => {
        timers.forEach(clearInterval);
        clearTimeout(hideTimer);
        running = null;
        native.brightness(-1);
        setWindow({ keepOn: true });
      });
      running = view;
      // The orientation is locked: lying flat, the sensor would flip the picture on a bump or a brake.
      setWindow({ orientation: 'landscape-locked', immersive: true, keepOn: true });
      place();
      dim();
      view.update(state, options);
      showControls();
    }

    life.sensor(SENSOR.light, 5, ([value]) => { lux = value; });
    life.every(250, () => {
      state = JSON.parse(native.gpsState(false));
      (running || preview).update(state, options);
      status.update(state);
    });
    life.every(15000, () => { options.hot = JSON.parse(native.battery()).temperature >= HOT_CELSIUS; });
    life.onClose(() => native.gpsWanted(false));
    if (native.hasPermission('ACCESS_FINE_LOCATION')) {
      native.gpsWanted(true);
    }
    const limit = preferences.get('speedLimit', 0);
    native.gpsLimit(limit / UNITS[preferences.get('speedUnit', 'kmh')][1]);

    root.append(status.element, h('div', { class: 'windshield-preview' }, preview.element), button('Começar', start, 'primary'),
      segmented(COLORS.map(([key, name]) => [key, name]), options.color, save('color', 'windshieldColor')),
      segmented([['auto', 'Brilho automático'], ['max', 'Máximo'], ['night', 'Noite']], options.light, save('light', 'windshieldLight')),
      toggle('Mostrar direção, hora e km', options.details, save('details', 'windshieldDetails')),
      button('Mudar limite e unidade', () => window.__open('speed')),
      h('p', { class: 'note' }, 'Com o carro parado, deite o celular no painel, tela para cima, encostado no vidro, sobre algo que não escorregue. Se o número sair de cabeça para baixo, toque na tela e use Girar. Se sair ao contrário, use Espelhar.'),
      h('p', { class: 'note' }, 'De noite reflete bem no vidro puro. Com sol forte some: uma película HUD no vidro ajuda e também tira a imagem dupla. Não deixe o celular no painel ao sol, ele esquenta e baixa o brilho sozinho.'));
  },
};
