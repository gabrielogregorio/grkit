import { device, native } from '../core/native.js';
import { button, format, h, overlay, setWindow } from '../core/ui.js';
import { Surface, circle, line, text } from '../core/draw.js';

const SOLID = ['#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff', '#00ffff', '#ff00ff', '#ffff00', '#808080'];
const CELL = 40;
const HINT_MS = 2500;

/** Opens a full-screen test; `start` receives the drawing surface and returns { frame, down, move, up, close }. */
function openTest(hint, start) {
  const surface = new Surface('');
  const message = h('div', { class: 'hint' }, hint);
  const screen = h('div', { class: 'full' }, surface.canvas, message);
  let running = true;
  let close = () => {};
  const leave = () => close();
  const test = start(surface, (value) => { message.textContent = value; }, leave);
  close = overlay(screen, () => {
    running = false;
    native.brightness(-1);
    setWindow({});
    test.close?.();
  });
  screen.append(h('button', { class: 'close', onclick: leave }, 'Sair'));
  if (test.keepHint !== true) {
    setTimeout(() => { if (running && message.textContent === hint) { message.textContent = ''; } }, HINT_MS);
  }
  for (const [name, handler] of [['pointerdown', test.down], ['pointermove', test.move], ['pointerup', test.up], ['pointercancel', test.up]]) {
    if (handler) {
      surface.canvas.addEventListener(name, handler);
    }
  }
  setWindow({ immersive: true, keepOn: true });
  native.brightness(1);
  const loop = (time) => {
    if (running) {
      test.frame(surface.begin(), time);
      requestAnimationFrame(loop);
    }
  };
  requestAnimationFrame(loop);
}

function solidColors() {
  openTest('Toque para trocar a cor. Procure ponto aceso, apagado ou mancha.', (surface) => {
    let index = 0;

    return { down: () => { index = (index + 1) % SOLID.length; }, frame: (context) => { context.fillStyle = SOLID[index]; context.fillRect(0, 0, surface.width, surface.height); } };
  });
}

function burnIn() {
  const tones = ['#808080', '#404040', '#1c1c1c', '#c03030', '#30a030', '#3050c0'];
  openTest('Toque para trocar o tom. Procure fantasma de teclado, relógio ou barra.', (surface) => {
    let index = 0;

    return { down: () => { index = (index + 1) % tones.length; }, frame: (context) => { context.fillStyle = tones[index]; context.fillRect(0, 0, surface.width, surface.height); } };
  });
}

function gradients() {
  const ramps = [['#000', '#fff'], ['#000', '#f00'], ['#000', '#0f0'], ['#000', '#00f'], ['#f00', '#00f']];
  openTest('Toque para trocar. O degradê deve ser liso, sem faixas.', (surface) => {
    let index = 0;

    return { down: () => { index = (index + 1) % ramps.length; }, frame: (context) => {
      const ramp = context.createLinearGradient(0, 0, 0, surface.height);
      ramp.addColorStop(0, ramps[index][0]);
      ramp.addColorStop(1, ramps[index][1]);
      context.fillStyle = ramp;
      context.fillRect(0, 0, surface.width, surface.height);
    } };
  });
}

function shades() {
  openTest('Quantos quadros você distingue do fundo? Toque para alternar escuro e claro.', (surface) => {
    let dark = true;

    return { keepHint: true, down: () => { dark = !dark; }, frame: (context) => {
      context.fillStyle = dark ? '#000' : '#fff';
      context.fillRect(0, 0, surface.width, surface.height);
      const width = surface.width / 3;
      const height = (surface.height - 220) / 5;
      for (let index = 0; index < 15; index += 1) {
        const level = dark ? index + 1 : 254 - index;
        const [x, y] = [(index % 3) * width, 80 + Math.floor(index / 3) * height];
        context.fillStyle = `rgb(${level},${level},${level})`;
        context.fillRect(x + 10, y + 10, width - 20, height - 20);
        text(context, String(level), x + width / 2, y + height / 2, { size: 13, color: dark ? '#555' : '#aaa' });
      }
    } };
  });
}

function sharpness() {
  openTest('As linhas devem ficar nítidas e retas até a borda.', (surface) => ({ frame: (context) => {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, surface.width, surface.height);
    const pixel = 1 / window.devicePixelRatio;
    for (let x = 0; x < surface.width; x += 20) {
      line(context, x, 0, x, surface.height, '#000', pixel);
    }
    for (let y = 0; y < surface.height; y += 20) {
      line(context, 0, y, surface.width, y, '#000', pixel);
    }
    circle(context, surface.width / 2, surface.height / 2, surface.width / 2 - 2, { stroke: '#d00', width: 1 });
    context.fillStyle = '#fff';
    context.fillRect(30, surface.height / 2 - 70, surface.width - 60, 140);
    [8, 10, 12, 16].forEach((size, index) => text(context, `Texto de ${size}: o rato roeu a roupa`, surface.width / 2, surface.height / 2 - 48 + index * 32, { size, color: '#000' }));
  } }));
}

export function touchPaint(onresult = () => {}) {
  openTest('Passe o dedo por toda a tela, incluindo cantos e bordas.', (surface, say, leave) => {
    const painted = new Set();
    let done = false;
    const paint = (event) => {
      for (const point of event.getCoalescedEvents?.().length ? event.getCoalescedEvents() : [event]) {
        painted.add(`${Math.floor(point.offsetX / (surface.width / columns()))},${Math.floor(point.offsetY / (surface.height / rows()))}`);
      }
    };
    const columns = () => Math.max(1, Math.round(surface.width / CELL));
    const rows = () => Math.max(1, Math.round(surface.height / CELL));

    return { down: paint, move: paint, close: () => { if (!done) { onresult(false); } }, frame: (context) => {
      const [width, height] = [surface.width / columns(), surface.height / rows()];
      for (let column = 0; column < columns(); column += 1) {
        for (let row = 0; row < rows(); row += 1) {
          context.fillStyle = painted.has(`${column},${row}`) ? '#1B7345' : '#26292C';
          context.fillRect(column * width + 1, row * height + 1, width - 2, height - 2);
        }
      }
      const total = columns() * rows();
      if (painted.size > 0 && !done) {
        say(`${format((painted.size / total) * 100)}% coberto`);
      }
      if (painted.size >= total && !done) {
        done = true;
        say('Toque funcionando na tela inteira.');
        native.vibrate(200, 200);
        onresult(true);
        setTimeout(leave, 1200);
      }
    } };
  });
}

function multitouch() {
  openTest('Encoste vários dedos ao mesmo tempo.', (surface, say) => {
    const touches = new Map();
    let most = 0;
    const update = (event) => {
      touches.set(event.pointerId, [event.offsetX, event.offsetY]);
      most = Math.max(most, touches.size);
      say(`${touches.size} agora, máximo ${most}`);
    };

    return { keepHint: true, down: update, move: update, up: (event) => { touches.delete(event.pointerId); say(`${touches.size} agora, máximo ${most}`); }, frame: (context) => {
      context.fillStyle = '#1A1C1E';
      context.fillRect(0, 0, surface.width, surface.height);
      let index = 0;
      for (const [x, y] of touches.values()) {
        const color = `hsl(${(index * 67) % 360} 80% 65%)`;
        line(context, x, 0, x, surface.height, color, 1);
        line(context, 0, y, surface.width, y, color, 1);
        circle(context, x, y, 46, { stroke: color, width: 4 });
        text(context, `${format(x)}, ${format(y)}`, x, y - 66, { color, size: 14 });
        index += 1;
      }
    } };
  });
}

function smoothness() {
  openTest('Siga as barras com os olhos: elas devem andar sem tranco.', (surface, say) => {
    let intervals = [];
    let last = 0;
    let spoken = 0;

    return { keepHint: true, frame: (context, time) => {
      if (last) {
        intervals = [...intervals, time - last].slice(-240);
      }
      last = time;
      context.fillStyle = '#1A1C1E';
      context.fillRect(0, 0, surface.width, surface.height);
      [240, 480, 960].forEach((speed, index) => {
        const x = ((time / 1000) * speed) % (surface.width + 60);
        context.fillStyle = ['#FF7440', '#ECEDEA', '#55CB91'][index];
        context.fillRect(x - 60, 120 + index * 170, 60, 130);
      });
      if (intervals.length > 30 && time - spoken > 500) {
        spoken = time;
        const mean = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
        const late = intervals.filter((value) => value > mean * 1.6).length;
        say(`${format(1000 / mean)} quadros por segundo, ${late} atrasados nos últimos ${intervals.length}`);
      }
    } };
  });
}

function brightness() {
  openTest('Arraste para cima e para baixo para mudar o brilho.', (surface, say) => {
    let level = 1;
    const change = (event) => {
      if (event.buttons || event.pointerType === 'touch') {
        level = Math.max(0.01, 1 - event.offsetY / surface.height);
        native.brightness(level);
        say(`Brilho ${format(level * 100)}%`);
      }
    };

    return { down: change, move: change, frame: (context) => {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, surface.width, surface.height);
    } };
  });
}

export default {
  id: 'screens', title: 'Testes de tela', icon: 'screen',
  mount(root) {
    setWindow({});
    const tests = [
      ['Pixels mortos', 'Cores puras em tela cheia', solidColors], ['Tela marcada (burn-in)', 'Tons lisos que revelam fantasmas', burnIn], ['Toque na tela inteira', 'Acha área que não responde', () => touchPaint()],
      ['Vários dedos', 'Quantos toques ao mesmo tempo', multitouch], ['Fluidez', 'Quadros por segundo de verdade', smoothness], ['Degradê', 'Faixas e saltos de cor', gradients],
      ['Preto e branco extremos', 'Detalhe em sombra e em luz', shades], ['Nitidez', 'Grade de 1 pixel e texto pequeno', sharpness], ['Brilho', 'Do mínimo ao máximo', brightness],
    ];
    root.append(h('p', { class: 'note' }, `${device.widthPixels} x ${device.heightPixels}, ${format(device.ydpi)} pontos por polegada, ${format(device.refreshRate)} Hz agora`),
      h('div', { class: 'list' }, tests.map(([name, detail, open]) => h('button', { onclick: open }, h('span', { class: 'name' }, name, h('small', {}, detail)), h('span', { class: 'value' }, '›')))));
  },
};
