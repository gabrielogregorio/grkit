import { device, native } from '../core/native.ts';
import { format, h, overlay, setWindow, type Tool } from '../core/ui.ts';
import { Surface, circle, line, text } from '../core/draw.ts';
import type { Point } from '../core/types.ts';

const SOLID = ['#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff', '#00ffff', '#ff00ff', '#ffff00', '#808080'];
const TONES = ['#808080', '#404040', '#1c1c1c', '#c03030', '#30a030', '#3050c0'];
const RAMPS = [
  ['#000', '#fff'],
  ['#000', '#f00'],
  ['#000', '#0f0'],
  ['#000', '#00f'],
  ['#f00', '#00f'],
] as const;
const BARS = [
  { speed: 240, color: '#FF7440' },
  { speed: 480, color: '#ECEDEA' },
  { speed: 960, color: '#55CB91' },
];
const TEXT_SIZES = [8, 10, 12, 16];
const CELL = 40;
const HINT_MS = 2500;

type PointerHandler = (event: PointerEvent) => void;
interface ScreenTest {
  readonly frame: (context: CanvasRenderingContext2D, time: number) => void;
  readonly down?: PointerHandler;
  readonly move?: PointerHandler;
  readonly up?: PointerHandler;
  readonly close?: () => void;
  readonly keepHint?: boolean;
}
interface Stage {
  readonly surface: Surface;
  readonly say: (text: string) => void;
  readonly leave: () => void;
}

/** Opens a full-screen test. */
function openTest(hint: string, start: (stage: Stage) => ScreenTest): void {
  const surface = new Surface('');
  const message = h('div', { class: 'hint' }, hint);
  const screen = h('div', { class: 'full' }, surface.canvas, message);
  let running = true;
  const leave = overlay(screen, () => {
    running = false;
    native.brightness(-1);
    setWindow({});
    test.close?.();
  });
  const test = start({
    surface,
    say: (value) => {
      message.textContent = value;
    },
    leave,
  });
  screen.append(h('button', { class: 'close', onclick: leave }, 'Sair'));
  if (!test.keepHint) {
    setTimeout(() => {
      if (running && message.textContent === hint) {
        message.textContent = '';
      }
    }, HINT_MS);
  }
  const { canvas } = surface;
  if (test.down) {
    canvas.addEventListener('pointerdown', test.down);
  }
  if (test.move) {
    canvas.addEventListener('pointermove', test.move);
  }
  if (test.up) {
    canvas.addEventListener('pointerup', test.up);
    canvas.addEventListener('pointercancel', test.up);
  }
  setWindow({ immersive: true, keepOn: true });
  native.brightness(1);
  const loop = (time: number): void => {
    if (running) {
      test.frame(surface.begin(), time);
      requestAnimationFrame(loop);
    }
  };
  requestAnimationFrame(loop);
}

function fillScreen(context: CanvasRenderingContext2D, surface: Surface, paint: string | CanvasGradient): void {
  context.fillStyle = paint;
  context.fillRect(0, 0, surface.width, surface.height);
}

/** Pages of one plain color each; a touch goes to the next. */
function plainPages(hint: string, pages: readonly string[]): void {
  openTest(hint, ({ surface }) => {
    let index = 0;

    return {
      down: () => {
        index = (index + 1) % pages.length;
      },
      frame: (context) => fillScreen(context, surface, pages[index] ?? '#000'),
    };
  });
}

const solidColors = (): void => plainPages('Toque para trocar a cor. Procure ponto aceso, apagado ou mancha.', SOLID);
const burnIn = (): void => plainPages('Toque para trocar o tom. Procure fantasma de teclado, relógio ou barra.', TONES);

function gradients(): void {
  openTest('Toque para trocar. O degradê deve ser liso, sem faixas.', ({ surface }) => {
    let index = 0;

    return {
      down: () => {
        index = (index + 1) % RAMPS.length;
      },
      frame: (context) => {
        const ramp = context.createLinearGradient(0, 0, 0, surface.height);
        const [top, bottom] = RAMPS[index] ?? RAMPS[0];
        ramp.addColorStop(0, top);
        ramp.addColorStop(1, bottom);
        fillScreen(context, surface, ramp);
      },
    };
  });
}

function shades(): void {
  openTest('Quantos quadros você distingue do fundo? Toque para alternar escuro e claro.', ({ surface }) => {
    let dark = true;

    return {
      keepHint: true,
      down: () => {
        dark = !dark;
      },
      frame: (context) => {
        fillScreen(context, surface, dark ? '#000' : '#fff');
        const width = surface.width / 3;
        const height = (surface.height - 220) / 5;
        for (let index = 0; index < 15; index += 1) {
          const level = dark ? index + 1 : 254 - index;
          const [x, y] = [(index % 3) * width, 80 + Math.floor(index / 3) * height];
          context.fillStyle = `rgb(${level},${level},${level})`;
          context.fillRect(x + 10, y + 10, width - 20, height - 20);
          text(context, String(level), x + width / 2, y + height / 2, { size: 13, color: dark ? '#555' : '#aaa' });
        }
      },
    };
  });
}

function sharpness(): void {
  openTest('As linhas devem ficar nítidas e retas até a borda.', ({ surface }) => ({
    frame: (context) => {
      fillScreen(context, surface, '#fff');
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
      TEXT_SIZES.forEach((size, index) =>
        text(
          context,
          `Texto de ${size}: o rato roeu a roupa`,
          surface.width / 2,
          surface.height / 2 - 48 + index * 32,
          { size, color: '#000' },
        ),
      );
    },
  }));
}

export function touchPaint(onresult?: (complete: boolean) => void): void {
  openTest('Passe o dedo por toda a tela, incluindo cantos e bordas.', ({ surface, say, leave }) => {
    const painted = new Set<string>();
    let done = false;
    const paint = (event: PointerEvent): void => {
      for (const point of [event, ...event.getCoalescedEvents()]) {
        painted.add(
          `${Math.floor(point.offsetX / (surface.width / columns()))},${Math.floor(point.offsetY / (surface.height / rows()))}`,
        );
      }
    };
    const columns = (): number => Math.max(1, Math.round(surface.width / CELL));
    const rows = (): number => Math.max(1, Math.round(surface.height / CELL));

    return {
      down: paint,
      move: paint,
      close: () => {
        if (!done) {
          onresult?.(false);
        }
      },
      frame: (context) => {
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
          onresult?.(true);
          setTimeout(leave, 1200);
        }
      },
    };
  });
}

function multitouch(): void {
  openTest('Encoste vários dedos ao mesmo tempo.', ({ surface, say }) => {
    const touches = new Map<number, Point>();
    let most = 0;
    const update = (event: PointerEvent): void => {
      touches.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
      most = Math.max(most, touches.size);
      say(`${touches.size} agora, máximo ${most}`);
    };

    return {
      keepHint: true,
      down: update,
      move: update,
      up: (event) => {
        touches.delete(event.pointerId);
        say(`${touches.size} agora, máximo ${most}`);
      },
      frame: (context) => {
        fillScreen(context, surface, '#1A1C1E');
        let index = 0;
        for (const { x, y } of touches.values()) {
          const color = `hsl(${(index * 67) % 360} 80% 65%)`;
          line(context, x, 0, x, surface.height, color, 1);
          line(context, 0, y, surface.width, y, color, 1);
          circle(context, x, y, 46, { stroke: color, width: 4 });
          text(context, `${format(x)}, ${format(y)}`, x, y - 66, { color, size: 14 });
          index += 1;
        }
      },
    };
  });
}

function smoothness(): void {
  openTest('Siga as barras com os olhos: elas devem andar sem tranco.', ({ surface, say }) => {
    let intervals: number[] = [];
    let last = 0;
    let spoken = 0;

    return {
      keepHint: true,
      frame: (context, time) => {
        if (last) {
          intervals = [...intervals, time - last].slice(-240);
        }
        last = time;
        fillScreen(context, surface, '#1A1C1E');
        BARS.forEach(({ speed, color }, index) => {
          const x = ((time / 1000) * speed) % (surface.width + 60);
          context.fillStyle = color;
          context.fillRect(x - 60, 120 + index * 170, 60, 130);
        });
        if (intervals.length > 30 && time - spoken > 500) {
          spoken = time;
          const mean = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
          const late = intervals.filter((value) => value > mean * 1.6).length;
          say(`${format(1000 / mean)} quadros por segundo, ${late} atrasados nos últimos ${intervals.length}`);
        }
      },
    };
  });
}

function brightness(): void {
  openTest('Arraste para cima e para baixo para mudar o brilho.', ({ surface, say }) => {
    let level = 1;
    const change = (event: PointerEvent): void => {
      if (event.buttons || event.pointerType === 'touch') {
        level = Math.max(0.01, 1 - event.offsetY / surface.height);
        native.brightness(level);
        say(`Brilho ${format(level * 100)}%`);
      }
    };

    return { down: change, move: change, frame: (context) => fillScreen(context, surface, '#fff') };
  });
}

const TESTS = [
  { name: 'Pixels mortos', detail: 'Cores puras em tela cheia', open: solidColors },
  { name: 'Tela marcada (burn-in)', detail: 'Tons lisos que revelam fantasmas', open: burnIn },
  { name: 'Toque na tela inteira', detail: 'Acha área que não responde', open: () => touchPaint() },
  { name: 'Vários dedos', detail: 'Quantos toques ao mesmo tempo', open: multitouch },
  { name: 'Fluidez', detail: 'Quadros por segundo de verdade', open: smoothness },
  { name: 'Degradê', detail: 'Faixas e saltos de cor', open: gradients },
  { name: 'Preto e branco extremos', detail: 'Detalhe em sombra e em luz', open: shades },
  { name: 'Nitidez', detail: 'Grade de 1 pixel e texto pequeno', open: sharpness },
  { name: 'Brilho', detail: 'Do mínimo ao máximo', open: brightness },
];

export const screensTool: Tool = {
  id: 'screens',
  title: 'Testes de tela',
  icon: 'screen',
  mount(root) {
    setWindow({});
    root.append(
      h(
        'p',
        { class: 'note' },
        `${device.widthPixels} x ${device.heightPixels}, ${format(device.ydpi)} pontos por polegada, ${format(device.refreshRate)} Hz agora`,
      ),
      h(
        'div',
        { class: 'list' },
        TESTS.map(({ name, detail, open }) =>
          h(
            'button',
            { onclick: open },
            h('span', { class: 'name' }, name, h('small', {}, detail)),
            h('span', { class: 'value' }, '›'),
          ),
        ),
      ),
    );
  },
};
