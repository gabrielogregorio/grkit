// Small street map on a canvas: drag, pinch, tap. The tiles come from OpenStreetMap through TileServer.java.
import { Surface, circle, colors, type Palette } from './draw.ts';
import { h } from './ui.ts';
import { native } from './native.ts';
import { clamp, fromMercator, toMercator } from './math.ts';
import type { Coordinates, Point } from './types.ts';

export interface Mark extends Coordinates {
  readonly accuracy: number | null;
  readonly kind: 'me' | 'rough' | 'pin';
}
interface Tile {
  image: HTMLImageElement;
  ready: boolean;
  failedAt: number;
}
interface Listeners {
  readonly ontap: (point: Coordinates) => void;
  readonly onmove: () => void;
  readonly onlocate: () => void;
}

const TILE = 256;
const [MIN_ZOOM, MAX_ZOOM, DEEPEST_TILE] = [2, 19, 19];
const KEPT_TILES = 160;
const RETRY_MS = 6000;
const TAP_SLOP = 9;
const EARTH = 40075016.686;
const ORIGIN: Point = { x: 0, y: 0 };

export class StreetMap {
  readonly surface = new Surface('');
  readonly element: HTMLElement;
  private level: number;
  private center: Point;
  private readonly tiles = new Map<string, Tile>();
  private marks: readonly Mark[] = [];
  private markText = '';
  private dirty = true;
  private readonly offline: HTMLElement;

  constructor({ latitude, longitude, zoom }: Coordinates & { zoom: number }, { ontap, onmove, onlocate }: Listeners) {
    this.center = toMercator(latitude, longitude);
    this.level = zoom;
    this.offline = h('p', { class: 'map-offline', hidden: true }, 'O mapa não carregou. Confira a internet.');
    const nudge = (steps: number): void => {
      this.zoomAt(steps, this.surface.width / 2, this.surface.height / 2);
    };
    this.element = h(
      'div',
      { class: 'map' },
      this.surface.canvas,
      this.offline,
      h(
        'div',
        { class: 'map-buttons' },
        h('button', { 'aria-label': 'Aproximar', onclick: () => nudge(1) }, '+'),
        h('button', { 'aria-label': 'Afastar', onclick: () => nudge(-1) }, '−'),
        h('button', { class: 'wide', onclick: onlocate }, 'Onde estou'),
      ),
      h(
        'button',
        { class: 'map-credit', onclick: () => native.openLink('https://www.openstreetmap.org/copyright') },
        '© colaboradores do OpenStreetMap',
      ),
    );
    this.listen(ontap, onmove);
  }

  look(latitude: number, longitude: number, zoom = this.level): void {
    this.center = toMercator(latitude, longitude);
    this.level = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    this.dirty = true;
  }

  setMarks(marks: readonly Mark[]): void {
    const text = JSON.stringify(marks);
    if (text !== this.markText) {
      this.markText = text;
      this.marks = marks;
      this.dirty = true;
    }
  }

  get zoom(): number {
    return this.level;
  }

  private get span(): number {
    return TILE * 2 ** this.level;
  }

  private moveBy(dx: number, dy: number): void {
    this.center = {
      x: (((this.center.x - dx / this.span) % 1) + 1) % 1,
      y: clamp(this.center.y - dy / this.span, 0, 1),
    };
    this.dirty = true;
  }

  private zoomAt(steps: number, x: number, y: number): void {
    const [dx, dy] = [x - this.surface.width / 2, y - this.surface.height / 2];
    const before = this.span;
    this.level = clamp(this.level + steps, MIN_ZOOM, MAX_ZOOM);
    this.moveBy(-(dx * this.span) / before + dx, -(dy * this.span) / before + dy);
  }

  private listen(ontap: (point: Coordinates) => void, onmove: () => void): void {
    const canvas = this.surface.canvas;
    const fingers = new Map<number, Point>();
    let travelled = 0;
    let mostFingers = 0;
    const spread = (): { x: number; y: number; size: number } => {
      const [a = ORIGIN, b = ORIGIN] = fingers.values();

      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, size: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)) };
    };
    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId);
      if (fingers.size === 0) {
        travelled = 0;
        mostFingers = 0;
      }
      fingers.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
      mostFingers = Math.max(mostFingers, fingers.size);
    });
    canvas.addEventListener('pointermove', (event) => {
      const old = fingers.get(event.pointerId);
      if (!old) {
        return;
      }
      const next = { x: event.offsetX, y: event.offsetY };
      if (fingers.size === 2) {
        const before = spread();
        fingers.set(event.pointerId, next);
        const after = spread();
        this.moveBy(after.x - before.x, after.y - before.y);
        this.zoomAt(Math.log2(after.size / before.size), after.x, after.y);
        onmove();
      } else {
        travelled += Math.hypot(next.x - old.x, next.y - old.y);
        fingers.set(event.pointerId, next);
        if (fingers.size === 1 && (travelled > TAP_SLOP || mostFingers > 1)) {
          this.moveBy(next.x - old.x, next.y - old.y);
          onmove();
        }
      }
    });
    const lift = (event: PointerEvent): void => {
      if (
        fingers.delete(event.pointerId) &&
        event.type === 'pointerup' &&
        fingers.size === 0 &&
        mostFingers === 1 &&
        travelled <= TAP_SLOP
      ) {
        const x = this.center.x + (event.offsetX - this.surface.width / 2) / this.span;
        const y = this.center.y + (event.offsetY - this.surface.height / 2) / this.span;
        ontap(fromMercator({ x: ((x % 1) + 1) % 1, y: clamp(y, 0, 1) }));
      }
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
  }

  private tile(level: number, column: number, row: number, load: boolean): Tile | undefined {
    const key = `${level}/${column}/${row}`;
    let tile = this.tiles.get(key);
    if (tile) {
      this.tiles.delete(key);
      this.tiles.set(key, tile);
    }
    if (load && (!tile || (tile.failedAt && Date.now() - tile.failedAt > RETRY_MS))) {
      tile = { image: new Image(), ready: false, failedAt: 0 };
      const current = tile;
      current.image.onload = () => {
        current.ready = true;
        this.offline.hidden = true;
        this.dirty = true;
      };
      current.image.onerror = () => {
        current.failedAt = Date.now();
        this.offline.hidden = [...this.tiles.values()].some((other) => other.ready);
        setTimeout(() => {
          this.dirty = true;
        }, RETRY_MS + 100);
      };
      current.image.src = `/tiles/${key}.png`;
      this.tiles.set(key, current);
      if (this.tiles.size > KEPT_TILES) {
        const [oldest = key] = this.tiles.keys();
        this.tiles.delete(oldest);
      }
    }

    return tile;
  }

  /** Redraws only when something changed. */
  draw(): void {
    const { canvas } = this.surface;
    if (!this.dirty && canvas.clientWidth === this.surface.width && canvas.clientHeight === this.surface.height) {
      return;
    }
    this.dirty = false;
    const context = this.surface.begin();
    const { width, height } = this.surface;
    const palette = colors();
    // A little finer than one tile pixel per CSS pixel: sharper on dense screens, labels still readable.
    const level = clamp(Math.round(this.level + 0.4), 0, DEEPEST_TILE);
    const count = 2 ** level;
    const size = this.span / count;
    const left = this.center.x * this.span - width / 2;
    const top = this.center.y * this.span - height / 2;
    for (
      let row = Math.max(0, Math.floor(top / size));
      row <= Math.min(count - 1, Math.floor((top + height) / size));
      row += 1
    ) {
      for (let column = Math.floor(left / size); column <= Math.floor((left + width) / size); column += 1) {
        this.drawTile(
          context,
          level,
          ((column % count) + count) % count,
          row,
          column * size - left,
          row * size - top,
          size,
        );
      }
    }
    this.marks.forEach((mark) => this.drawMark(context, mark, palette));
  }

  private drawMark(context: CanvasRenderingContext2D, mark: Mark, palette: Palette): void {
    const point = toMercator(mark.latitude, mark.longitude);
    const x = (((point.x - this.center.x + 1.5) % 1) - 0.5) * this.span + this.surface.width / 2;
    const y = (point.y - this.center.y) * this.span + this.surface.height / 2;
    if (mark.accuracy) {
      const radius = (mark.accuracy / (EARTH * Math.cos((mark.latitude * Math.PI) / 180))) * this.span;
      circle(context, x, y, radius, { fill: 'rgba(36, 89, 189, .15)', stroke: 'rgba(36, 89, 189, .6)' });
    }
    if (mark.kind !== 'pin') {
      circle(context, x, y, 9, { fill: mark.kind === 'me' ? '#2459BD' : palette.mute, stroke: '#fff', width: 3 });

      return;
    }
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x - 15, y - 18, x - 15, y - 29);
    context.arc(x, y - 29, 15, Math.PI, 0);
    context.quadraticCurveTo(x + 15, y - 18, x, y);
    context.fillStyle = '#CC3D08';
    context.fill();
    context.strokeStyle = '#fff';
    context.lineWidth = 2;
    context.stroke();
    circle(context, x, y - 29, 5, { fill: '#fff' });
  }

  private drawTile(
    context: CanvasRenderingContext2D,
    level: number,
    column: number,
    row: number,
    x: number,
    y: number,
    size: number,
  ): void {
    const tile = this.tile(level, column, row, true);
    if (tile?.ready) {
      context.drawImage(tile.image, x, y, size + 0.5, size + 0.5);

      return;
    }
    // While it loads, a piece of a coarser tile already here fills the hole.
    for (let up = 1; up <= Math.min(level, 6); up += 1) {
      const parts = 2 ** up;
      const parent = this.tile(level - up, Math.floor(column / parts), Math.floor(row / parts), false);
      if (parent?.ready) {
        const piece = TILE / parts;
        context.drawImage(
          parent.image,
          (column % parts) * piece,
          (row % parts) * piece,
          piece,
          piece,
          x,
          y,
          size + 0.5,
          size + 0.5,
        );

        return;
      }
    }
  }
}
