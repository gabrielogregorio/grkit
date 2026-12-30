// Small DOM layer: element builder, shared controls and per-screen cleanup.
import type { Sensor } from './answers.ts';
import { device, findSensor, native, onNative, subscribe, type ReadingHandler } from './native.ts';
import type { IconName } from './icons.ts';
import type { Close, Orientation } from './types.ts';

type Handlers = { [K in keyof HTMLElementEventMap as `on${K}`]?: (event: HTMLElementEventMap[K]) => void };
type Attribute = string | number | boolean | null | undefined;
type Properties = Handlers & Record<`aria-${string}`, Attribute> & Partial<Record<PlainAttribute, Attribute>>;
export type Child = Node | string | null | undefined | false;

type PlainAttribute =
  | 'accept'
  | 'autoplay'
  | 'class'
  | 'enterkeyhint'
  | 'hidden'
  | 'inputmode'
  | 'max'
  | 'maxlength'
  | 'min'
  | 'placeholder'
  | 'playsinline'
  | 'role'
  | 'rows'
  | 'selected'
  | 'step'
  | 'style'
  | 'type'
  | 'value';

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  properties: Properties = {},
  ...children: (Child | readonly Child[])[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(properties)) {
    if (typeof value === 'function') {
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- `Handlers` already ties each name to its event.
      element.addEventListener(key.slice(2), value as EventListener);
    } else if (value !== false && value !== null && value !== undefined) {
      element.setAttribute(key, value === true ? '' : String(value));
    }
  }
  if (element instanceof HTMLButtonElement && !element.hasAttribute('type')) {
    element.type = 'button';
  }
  element.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));

  return element;
}

export function saveText(name: string, mimeType: string, text: string): void {
  toast(native.export(name, mimeType, text) ? 'Salvo em Downloads/GRKit' : 'Não consegui salvar o arquivo.');
}

export function format(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '-';
  }
  const text = value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

  return /^-[0,.]+$/.test(text) ? text.slice(1) : text;
}

export function button(label: string, onclick: (event: MouseEvent) => void, kind = ''): HTMLButtonElement {
  return h('button', { class: `button ${kind}`, onclick }, label);
}

export function toggle(label: string, initial: boolean, onchange: (active: boolean) => void): HTMLButtonElement {
  let active = initial;
  const element = h(
    'button',
    {
      class: 'button',
      onclick: () => {
        active = !active;
        paint();
        onchange(active);
      },
    },
    label,
  );
  const paint = (): void => {
    element.classList.toggle('on', active);
    element.setAttribute('aria-pressed', String(active));
  };
  paint();

  return element;
}

export function segmented<T extends string | number | boolean>(
  options: readonly (readonly [value: T, label: string])[],
  initial: T,
  onchange: (value: T) => void,
): HTMLDivElement {
  const choices = options.map(([value, label]) => ({
    value,
    element: h(
      'button',
      {
        onclick: () => {
          select(value);
          onchange(value);
        },
      },
      label,
    ),
  }));
  const select = (chosen: T): void =>
    choices.forEach(({ value, element }) => element.setAttribute('aria-pressed', String(value === chosen)));
  select(initial);

  return h(
    'div',
    { class: 'segmented' },
    choices.map(({ element }) => element),
  );
}

export interface Readouts<K extends string> {
  readonly element: HTMLElement;
  readonly set: (key: K, text: string) => void;
}

/** Labeled values updated by key: readouts([['max', 'Máxima']]).set('max', '80 km/h'). */
export function readouts<K extends string>(fields: readonly (readonly [K, string])[]): Readouts<K> {
  const values = new Map(fields.map(([key]) => [key, h('b', {}, '-')]));
  const element = h(
    'div',
    { class: 'readouts' },
    fields.map(([key, label]) => h('div', {}, h('small', {}, label), values.get(key))),
  );

  return {
    element,
    set: (key, text) => {
      const value = values.get(key);
      if (value && value.textContent !== text) {
        value.textContent = text;
      }
    },
  };
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function toast(message: string): void {
  document.querySelector('.toast')?.remove();
  const element = h('div', { class: 'toast', role: 'status' }, message);
  document.body.append(element);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.remove(), 3500);
}

export const overlays: { close: Close }[] = [];

/** Covers the screen until closed by its own control or by the back gesture. */
export function overlay(element: HTMLElement, onclose?: Close): Close {
  const layer = {
    close: () => {
      const position = overlays.indexOf(layer);
      if (position >= 0) {
        overlays.splice(position, 1);
        element.remove();
        onclose?.();
      }
    },
  };
  overlays.push(layer);
  document.body.append(element);

  return layer.close;
}

export function sheet(title: string, build: (close: Close) => readonly Child[], onclose?: Close): Close {
  const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-label': title }, h('h2', {}, title));
  const veil = h(
    'div',
    {
      class: 'veil',
      onclick: (event) => {
        if (event.target === veil) {
          close();
        }
      },
    },
    panel,
  );
  const close = overlay(veil, onclose);
  panel.append(...build(close).filter((child) => child !== null && child !== undefined && child !== false));

  return close;
}

export function confirm(title: string, message: string, action: string, onconfirm: () => void): void {
  sheet(title, (close) => [
    h('p', { class: 'note' }, message),
    h(
      'div',
      { class: 'row' },
      button('Cancelar', close),
      button(
        action,
        () => {
          close();
          onconfirm();
        },
        'primary',
      ),
    ),
  ]);
}

/** Collects what a screen started, so leaving it stops sensors, timers and frames. */
export class Life {
  open = true;
  private closers: Close[] = [];

  onClose(closer: Close): void {
    this.closers.push(closer);
  }

  close(): void {
    this.open = false;
    this.closers
      .splice(0)
      .reverse()
      .forEach((closer) => closer());
  }

  every(milliseconds: number, action: () => void): void {
    action();
    const timer = setInterval(() => {
      if (!document.hidden) {
        action();
      }
    }, milliseconds);
    this.onClose(() => clearInterval(timer));
  }

  frame(action: (time: number) => void): void {
    const step = (time: number): void => {
      if (this.open) {
        action(time);
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }

  sensor(type: number | Sensor, hertz: number, handle: ReadingHandler): boolean {
    const sensor = typeof type === 'number' ? findSensor(type) : type;
    if (!sensor) {
      return false;
    }
    const { accepted, unsubscribe } = subscribe(sensor, hertz, handle);
    this.onClose(unsubscribe);

    return accepted;
  }

  native(name: string, handler: (payload: string) => void): void {
    this.onClose(onNative(name, handler));
  }
}

function setInsets(top: number, bottom: number): void {
  document.documentElement.style.setProperty('--top', `${top}px`);
  document.documentElement.style.setProperty('--bottom', `${bottom}px`);
}

setInsets(device.insetTop, device.insetBottom);
onNative('insets', (payload) => {
  const [top = 0, bottom = 0] = payload.split(',').map(Number);
  setInsets(top, bottom);
});

function isDark(): boolean {
  return document.documentElement.dataset.theme === 'dark';
}

export function setWindow({
  orientation = 'portrait',
  immersive = false,
  keepOn = false,
}: { orientation?: Orientation; immersive?: boolean; keepOn?: boolean } = {}): void {
  native.window(orientation, immersive, keepOn, isDark());
}

/** One entry of the home grid. Everything a screen turns on goes through `life`, which turns it off on the way out. */
export interface Tool {
  readonly id: string;
  readonly title: string;
  readonly icon: IconName;
  mount(root: HTMLElement, life: Life): void;
}

/** The number of a reading with its unit in small print. Returns the function that changes the number. */
export function bigNumber(unit = ''): { readonly element: HTMLElement; readonly set: (text: string) => void } {
  const value = document.createTextNode('-');

  return {
    element: h('div', { class: 'big' }, value, unit !== '' && h('i', {}, unit)),
    set: (text) => {
      value.data = text;
    },
  };
}
