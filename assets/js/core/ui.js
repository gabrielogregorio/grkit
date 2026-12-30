// Small DOM layer: element builder, shared controls, preferences and per-screen cleanup.
import { device, findSensor, native, onNative, subscribe } from './native.js';

export function h(tag, properties = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(properties || {})) {
    if (key.startsWith('on')) {
      element.addEventListener(key.slice(2), value);
    } else if (key === 'class') {
      element.className = value;
    } else if (value !== false && value !== null && value !== undefined) {
      element.setAttribute(key, value === true ? '' : value);
    }
  }
  if (tag === 'button' && !element.hasAttribute('type')) {
    element.type = 'button';
  }
  element.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));

  return element;
}

export function format(value, digits = 0) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '-';
  }
  const text = value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

  return /^-[0,.]+$/.test(text) ? text.slice(1) : text;
}

const PREFIX = 'grkit.';

export const preferences = {
  get(key, fallback) {
    try {
      const stored = localStorage.getItem(PREFIX + key);

      return stored === null ? fallback : JSON.parse(stored);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  },
  /** Removes the keys the test accepts. */
  remove(test) {
    Object.keys(localStorage).filter((name) => name.startsWith(PREFIX) && test(name.slice(PREFIX.length))).forEach((name) => localStorage.removeItem(name));
  },
};

export function button(label, onclick, kind = '') {
  return h('button', { class: `button ${kind}`, onclick }, label);
}

export function toggle(label, initial, onchange) {
  let active = initial;
  const element = h('button', { class: 'button', onclick: () => { active = !active; paint(); onchange(active); } }, label);
  const paint = () => {
    element.classList.toggle('on', active);
    element.setAttribute('aria-pressed', active);
  };
  paint();

  return element;
}

export function segmented(options, initial, onchange) {
  const buttons = options.map(([value, label]) => h('button', { onclick: () => { select(value); onchange(value); } }, label));
  const select = (value) => buttons.forEach((element, position) => element.setAttribute('aria-pressed', options[position][0] === value));
  select(initial);

  return h('div', { class: 'segmented' }, buttons);
}

/** Labeled values updated by key: readouts([['max', 'Máxima']]).set('max', '80 km/h'). */
export function readouts(fields) {
  const values = {};
  const element = h('div', { class: 'readouts' }, fields.map(([key, label]) => {
    values[key] = h('b', {}, '-');

    return h('div', {}, h('small', {}, label), values[key]);
  }));

  return { element, set: (key, text) => { if (values[key].textContent !== text) { values[key].textContent = text; } } };
}

let toastTimer = 0;

export function toast(message) {
  document.querySelector('.toast')?.remove();
  const element = h('div', { class: 'toast', role: 'status' }, message);
  document.body.append(element);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.remove(), 3500);
}

export const overlays = [];

/** Covers the screen until closed by its own control or by the back gesture. */
export function overlay(element, onclose = () => {}) {
  const layer = { close: () => {
    const position = overlays.indexOf(layer);
    if (position >= 0) {
      overlays.splice(position, 1);
      element.remove();
      onclose();
    }
  } };
  overlays.push(layer);
  document.body.append(element);

  return layer.close;
}

export function sheet(title, build, onclose) {
  const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-label': title }, h('h2', {}, title));
  const veil = h('div', { class: 'veil', onclick: (event) => { if (event.target === veil) { close(); } } }, panel);
  const close = overlay(veil, onclose);
  panel.append(...[build(close)].flat());

  return close;
}

export function confirm(title, message, action, onconfirm) {
  sheet(title, (close) => [
    h('p', { class: 'note' }, message),
    h('div', { class: 'row' }, button('Cancelar', close), button(action, () => { close(); onconfirm(); }, 'primary')),
  ]);
}

/** Collects what a screen started, so leaving it stops sensors, timers and frames. */
export class Life {
  constructor() {
    this.closers = [];
    this.open = true;
  }

  onClose(closer) {
    this.closers.push(closer);
  }

  close() {
    this.open = false;
    this.closers.splice(0).reverse().forEach((closer) => closer());
  }

  every(milliseconds, action) {
    action();
    const timer = setInterval(() => { if (!document.hidden) { action(); } }, milliseconds);
    this.onClose(() => clearInterval(timer));
  }

  frame(action) {
    const step = (time) => {
      if (this.open) {
        action(time);
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }

  sensor(type, hertz, callback) {
    const sensor = typeof type === 'number' ? findSensor(type) : type;
    if (!sensor) {
      return false;
    }
    const unsubscribe = subscribe(sensor, hertz, callback);
    this.onClose(unsubscribe);

    return unsubscribe.accepted !== false;
  }

  native(name, handler) {
    this.onClose(onNative(name, handler));
  }
}

export function setInsets(top, bottom) {
  document.documentElement.style.setProperty('--top', `${top}px`);
  document.documentElement.style.setProperty('--bottom', `${bottom}px`);
}

setInsets(device.insetTop, device.insetBottom);
onNative('insets', (payload) => setInsets(...payload.split(',').map(Number)));

export function isDark() {
  return document.documentElement.dataset.theme === 'dark';
}

export function setWindow({ orientation = 'portrait', immersive = false, keepOn = false } = {}) {
  native.window(orientation, immersive, keepOn, isDark());
}
