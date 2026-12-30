import { device } from '../core/native.ts';
import { preferences } from '../core/settings.ts';
import { button, format, h, segmented, setWindow, sheet, toast, type Tool } from '../core/ui.ts';
import { Surface, circle, colors, line, text } from '../core/draw.ts';
import { clamp } from '../core/math.ts';
import type { Close } from '../core/types.ts';

const CARD_WIDTH_MM = 53.98;
const MM_PER_INCH = 25.4;
const GRAB_RADIUS = 60;
const MODES = [
  ['length', 'Régua'],
  ['area', 'Área'],
  ['angle', 'Ângulo'],
] as const;
type Mode = (typeof MODES)[number][0];
interface Handle {
  x: number;
  y: number;
}
type Handles = readonly [Handle, Handle, Handle];

const screenPixelsPerMm = (): number => device.ydpi / device.density / MM_PER_INCH;

/** Starting handles. The ruler and the area use only the first two. */
function startingHandles(mode: Mode, width: number, height: number, unit: number): Handles {
  const spare = { x: width * 0.85, y: height * 0.35 };
  switch (mode) {
    case 'length':
      return [{ x: width / 2, y: 10 * unit }, { x: width / 2, y: 60 * unit }, spare];
    case 'area':
      return [{ x: width * 0.25, y: height * 0.25 }, { x: width * 0.75, y: height * 0.6 }, spare];
    case 'angle':
      return [{ x: width * 0.5, y: height * 0.7 }, { x: width * 0.2, y: height * 0.3 }, spare];
  }
}

export const rulerTool: Tool = {
  id: 'ruler',
  title: 'Régua',
  icon: 'ruler',
  mount(root, life) {
    setWindow({ keepOn: true });
    let mode = preferences.get('rulerMode');
    let scale = preferences.get('rulerScale');
    const surface = new Surface('grow');
    const canvas = surface.canvas;
    const pixelsPerMm = (): number => screenPixelsPerMm() * scale;
    let handles: Handles | null = null;
    let grabbed: { readonly handle: Handle; readonly dx: number; readonly dy: number } | null = null;

    canvas.addEventListener('pointerdown', (event) => {
      if (!handles) {
        return;
      }
      const used = mode === 'angle' ? handles : handles.slice(0, 2);
      const distance = (handle: Handle): number =>
        mode === 'length'
          ? Math.abs(handle.y - event.offsetY)
          : Math.hypot(handle.x - event.offsetX, handle.y - event.offsetY);
      const nearest = used.reduce((best, handle) => (distance(handle) < distance(best) ? handle : best));
      if (distance(nearest) < GRAB_RADIUS) {
        grabbed = { handle: nearest, dx: nearest.x - event.offsetX, dy: nearest.y - event.offsetY };
        canvas.setPointerCapture(event.pointerId);
      }
    });
    canvas.addEventListener('pointermove', (event) => {
      if (grabbed) {
        grabbed.handle.x = clamp(event.offsetX + grabbed.dx, 0, surface.width);
        grabbed.handle.y = clamp(event.offsetY + grabbed.dy, 0, surface.height);
      }
    });
    canvas.addEventListener('pointerup', () => {
      grabbed = null;
    });
    canvas.addEventListener('pointercancel', () => {
      grabbed = null;
    });

    life.frame(() => {
      const context = surface.begin();
      handles ??= startingHandles(mode, surface.width, surface.height, pixelsPerMm());
      const unit = pixelsPerMm();
      if (mode === 'length') {
        drawLength(context, surface, handles, unit);
      } else if (mode === 'area') {
        drawArea(context, handles, unit);
      } else {
        drawAngle(context, handles);
      }
    });

    const calibrate = (): Close =>
      sheet('Calibrar a régua', (close) => {
        const card = new Surface('card');
        card.canvas.style.height = '340px';
        const slider = h('input', {
          type: 'range',
          min: 0.85,
          max: 1.15,
          step: 0.001,
          value: scale,
          'aria-label': 'Ajuste da escala',
        });
        const paint = (): void => {
          const context = card.begin();
          const palette = colors();
          const width = CARD_WIDTH_MM * screenPixelsPerMm() * Number(slider.value);
          const left = (card.width - width) / 2;
          context.fillStyle = palette.panel;
          context.fillRect(left, 0, width, 340);
          line(context, left, 0, left, 340, palette.accent, 1.5);
          line(context, left + width, 0, left + width, 340, palette.accent, 1.5);
          text(context, 'cartão em pé aqui', card.width / 2, 170, { size: 16, color: palette.mute });
        };
        slider.addEventListener('input', paint);
        requestAnimationFrame(paint);

        return [
          h(
            'p',
            { class: 'note' },
            'Encoste um cartão de banco ou RG novo em pé na tela e ajuste até as linhas baterem com as laterais dele.',
          ),
          card.canvas,
          slider,
          h(
            'div',
            { class: 'row' },
            button('Padrão', () => {
              slider.value = '1';
              paint();
            }),
            button(
              'Salvar',
              () => {
                scale = Number(slider.value);
                preferences.set('rulerScale', scale);
                toast('Régua calibrada.');
                close();
              },
              'primary',
            ),
          ),
        ];
      });

    root.classList.add('fixed');
    root.append(
      canvas,
      segmented(MODES, mode, (choice) => {
        mode = choice;
        preferences.set('rulerMode', choice);
        handles = null;
      }),
      button('Calibrar com um cartão', calibrate),
    );
    root.style.paddingLeft = '0';
    root.style.paddingRight = '0';
    for (const element of [...root.children].slice(1)) {
      if (element instanceof HTMLElement) {
        element.style.margin = '0 16px';
      }
    }
  },
};

/** Length of a tick mark: the longest division it falls on decides. */
function tickLength(
  tick: number,
  divisions: readonly (readonly [every: number, length: number])[],
  smallest: number,
): number {
  return divisions.find(([every]) => tick % every === 0)?.[1] ?? smallest;
}

function labelY(top: number, bottom: number, height: number): number {
  if (bottom - top > 130) {
    return clamp((top + bottom) / 2, 50, height - 50);
  }

  return bottom + 60 > height - 30 ? top - 60 : bottom + 50;
}

function drawLength(
  context: CanvasRenderingContext2D,
  { width, height }: Surface,
  [first, second]: Handles,
  unit: number,
): void {
  const palette = colors();
  const [top, bottom] = [Math.min(first.y, second.y), Math.max(first.y, second.y)];
  context.fillStyle = palette.panel;
  context.fillRect(0, top, width, bottom - top);
  for (let mm = 0; mm * unit <= height; mm += 1) {
    const length = tickLength(
      mm,
      [
        [10, 40],
        [5, 28],
      ],
      17,
    );
    line(context, 0, mm * unit, length, mm * unit, palette.ink, mm % 10 === 0 ? 1.8 : 1);
    if (mm % 10 === 0 && mm > 0) {
      text(context, String(mm / 10), 54, mm * unit, { size: 18, weight: 500 });
    }
  }
  const sixteenth = (MM_PER_INCH / 16) * unit;
  for (let tick = 0; tick * sixteenth <= height; tick += 1) {
    const length = tickLength(
      tick,
      [
        [16, 40],
        [8, 28],
        [4, 20],
      ],
      11,
    );
    line(context, width - length, tick * sixteenth, width, tick * sixteenth, palette.mute, tick % 16 === 0 ? 1.8 : 1);
    if (tick % 16 === 0 && tick > 0) {
      text(context, `${tick / 16}"`, width - 56, tick * sixteenth, { size: 16, color: palette.mute });
    }
  }
  for (const handle of [first, second]) {
    line(context, 0, handle.y, width, handle.y, palette.accent, 1.5);
    circle(context, width / 2, handle.y, 15, { fill: palette.accent });
    line(context, width / 2 - 6, handle.y - 3, width / 2 + 6, handle.y - 3, palette.panel, 2);
    line(context, width / 2 - 6, handle.y + 3, width / 2 + 6, handle.y + 3, palette.panel, 2);
  }
  const millimeters = (bottom - top) / unit;
  const place = labelY(top, bottom, height);
  text(context, `${format(millimeters / 10, 2)} cm`, width / 2, place - 8, { size: 34, weight: 500 });
  text(context, `${format(millimeters / MM_PER_INCH, 2)} pol`, width / 2, place + 22, {
    size: 16,
    color: palette.mute,
  });
}

function drawArea(context: CanvasRenderingContext2D, [first, second]: Handles, unit: number): void {
  const palette = colors();
  const left = Math.min(first.x, second.x);
  const top = Math.min(first.y, second.y);
  const width = Math.abs(first.x - second.x);
  const height = Math.abs(first.y - second.y);
  context.fillStyle = palette.panel;
  context.fillRect(left, top, width, height);
  context.strokeStyle = palette.accent;
  context.lineWidth = 1.5;
  context.strokeRect(left, top, width, height);
  circle(context, first.x, first.y, 13, { fill: palette.accent });
  circle(context, second.x, second.y, 13, { fill: palette.accent });
  const [w, t] = [width / unit / 10, height / unit / 10];
  text(context, `${format(w, 2)} x ${format(t, 2)} cm`, left + width / 2, top + height / 2 - 12, {
    size: 22,
    weight: 500,
  });
  text(context, `área ${format(w * t, 1)} cm²`, left + width / 2, top + height / 2 + 14, {
    size: 14,
    color: palette.mute,
  });
  text(context, `diagonal ${format(Math.hypot(w, t), 2)} cm`, left + width / 2, top + height / 2 + 34, {
    size: 14,
    color: palette.mute,
  });
}

function drawAngle(context: CanvasRenderingContext2D, [vertex, first, second]: Handles): void {
  const palette = colors();
  const start = Math.atan2(first.y - vertex.y, first.x - vertex.x);
  const end = Math.atan2(second.y - vertex.y, second.x - vertex.x);
  const turn = ((end - start + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  context.beginPath();
  context.moveTo(vertex.x, vertex.y);
  context.arc(vertex.x, vertex.y, 70, start, start + turn, turn < 0);
  context.fillStyle = palette.panel;
  context.fill();
  line(context, vertex.x, vertex.y, first.x, first.y, palette.accent, 2);
  line(context, vertex.x, vertex.y, second.x, second.y, palette.accent, 2);
  for (const handle of [vertex, first, second]) {
    circle(context, handle.x, handle.y, 13, { fill: handle === vertex ? palette.ink : palette.accent });
  }
  const degrees = Math.abs((turn * 180) / Math.PI);
  text(context, `${format(degrees, 1)}°`, vertex.x, vertex.y + 46, { size: 34, weight: 500 });
  text(context, `suplemento ${format(180 - degrees, 1)}°`, vertex.x, vertex.y + 76, { size: 14, color: palette.mute });
}
