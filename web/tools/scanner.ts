import { ScannedCodes, readAnswer, type ScannedCode } from '../core/answers.ts';
import { ensurePermission, isSimulated, native } from '../core/native.ts';
import { preferences, type ReadCode } from '../core/settings.ts';
import { button, confirm, h, saveText, setWindow, sheet, toast, toggle, type Tool } from '../core/ui.ts';
import { CameraPicker, cameraView, stopStream } from '../core/cameras.ts';
import { describe, formatName, needsSecondLook } from '../core/codes.ts';
import type { Close } from '../core/types.ts';
import { context2d } from '../core/draw.ts';
import { errorName } from '../core/errors.ts';

const HISTORY_LIMIT = 300;
const PAUSE_BETWEEN_FRAMES = 90;
const REPEAT_AFTER = 2500;
const LONG_SIDE = 1280;
const PICTURE_LONG_SIDE = 2400;
const LARGEST_ZOOM = 8;
const SIZE = { width: { ideal: 1920 }, height: { ideal: 1080 } };

const wait = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/** Quoted for CSV. The apostrophe keeps a spreadsheet from running the text as a formula. */
function csvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;

  return `"${safe.replace(/"/g, '""')}"`;
}

function toCsv(codes: readonly ReadCode[]): string {
  const rows = codes.map((entry) =>
    [new Date(entry.time).toLocaleString('sv'), formatName(entry.format), csvCell(entry.text)].join(';'),
  );

  // The first character makes Excel read accents right.
  return `\ufeff${['data;tipo;texto', ...rows].join('\n')}`;
}

/** The chosen picture as JPEG, over white because a code may have a transparent background. */
async function toJpeg(picture: Blob): Promise<string> {
  const image = await createImageBitmap(picture);
  const scale = Math.min(1, PICTURE_LONG_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = context2d(canvas);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL('image/jpeg', 0.92);
}

export const scannerTool: Tool = {
  id: 'scanner',
  title: 'Leitor de códigos',
  icon: 'scanner',
  mount(root, life) {
    setWindow({ keepOn: true });
    let history = preferences.get('codes');
    let several = preferences.get('codesSeveral');
    let stream: MediaStream | null = null;
    const picker = new CameraPicker(
      () => preferences.get('scannerCamera'),
      (label) => preferences.set('scannerCamera', label),
    );
    let attempt = 0;
    let waiting: ((codes: readonly ScannedCode[]) => void) | null = null;
    let reviewing = false;
    let frames = 0;
    let candidate = '';
    let last = { text: '', time: 0 };
    const picture = document.createElement('canvas');
    const pen = context2d(picture, { willReadFrequently: true });
    const message = h('p', { class: 'scan-message' }, 'Abrindo a câmera');
    const view = cameraView(h('div', { class: 'scan-frame' }), message);
    const { video } = view;
    const latest = h('button', {
      class: 'scan-latest',
      hidden: true,
      onclick: () => {
        const [newest] = history;
        if (newest) {
          review(newest);
        }
      },
    });
    const makeTorch = (): HTMLElement =>
      toggle('Luz', false, (on) => {
        picker.track
          ?.applyConstraints({ advanced: [{ torch: on }] })
          .catch(() => toast('Esta câmera não acende a luz.'));
      });
    let torch = makeTorch();
    const swap = button('Câmera', () => {
      if (opening || picker.cameras.length < 2) {
        return;
      }
      picker.chooseNext();
      stop();
      message.textContent = 'Trocando de câmera';
      void start();
    });
    swap.hidden = true;
    const zoom = h('input', {
      type: 'range',
      'aria-label': 'Zoom',
      hidden: true,
      oninput: () =>
        void picker.track?.applyConstraints({ advanced: [{ zoom: Number(zoom.value) }] }).catch(() => undefined),
    });
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => void readFile() });

    const decode = (data: string, thorough: boolean): Promise<readonly ScannedCode[]> =>
      new Promise((resolve) => {
        waiting = resolve;
        native.scan(data, thorough);
      });
    life.native('codes', (payload) => {
      const resolve = waiting;
      waiting = null;
      resolve?.(readAnswer(ScannedCodes, payload));
    });
    life.native('launch-failed', () => toast('Nenhum app no celular abre isso.'));

    const showLatest = (): void => {
      const [newest] = history;
      latest.hidden = !newest;
      if (newest) {
        latest.replaceChildren(h('b', {}, describe(newest.text, newest.format).title), h('span', {}, newest.text));
      }
    };
    const remember = (code: ScannedCode): ReadCode => {
      const entry = { ...code, time: Date.now() };
      history = [entry, ...history.filter((old) => old.text !== code.text)].slice(0, HISTORY_LIMIT);
      preferences.set('codes', history);
      showLatest();

      return entry;
    };
    const accept = (code: ScannedCode): void => {
      const now = Date.now();
      const repeated = last.text === code.text && now - last.time < REPEAT_AFTER;
      last = { text: code.text, time: now };
      if (repeated) {
        return;
      }
      native.vibrate(60, 200);
      const entry = remember(code);
      if (!several) {
        review(entry);
      }
    };

    const review = (entry: ReadCode): void => {
      reviewing = true;
      const { title, fields, link, wifi, copy, copyLabel } = describe(entry.text, entry.format);
      sheet(
        title,
        (close) => [
          fields.length > 0 &&
            h(
              'div',
              { class: 'list' },
              fields.map(([name, value]) =>
                h('div', {}, h('span', { class: 'name' }, name), h('span', { class: 'value' }, value)),
              ),
            ),
          h('p', { class: 'scan-text' }, entry.text),
          h('p', { class: 'note' }, `${formatName(entry.format)}, ${entry.text.length} caracteres`),
          link && button(link.label, () => void native.openLink(link.address), 'primary'),
          wifi && button('Abrir redes Wi-Fi', () => native.openWifiSettings()),
          button(
            copyLabel,
            () => {
              native.copy(copy);
              toast('Copiado');
            },
            link ? '' : 'primary',
          ),
          h(
            'div',
            { class: 'row' },
            button('Compartilhar', () => native.shareText(entry.text)),
            button('Ler outro', close),
          ),
        ],
        () => {
          reviewing = false;
          last = { text: entry.text, time: Date.now() };
        },
      );
    };

    const capture = (): string => {
      const width = video.videoWidth;
      const height = video.videoHeight;
      // Every other frame looks only at the middle in full detail, for small or dense codes.
      const close = frames % 2 === 1;
      const part = close ? 0.6 : 1;
      const [cutWidth, cutHeight] = [width * part, height * part];
      const scale = Math.min(1, LONG_SIDE / Math.max(cutWidth, cutHeight));
      picture.width = Math.round(cutWidth * scale);
      picture.height = Math.round(cutHeight * scale);
      pen.drawImage(
        video,
        (width - cutWidth) / 2,
        (height - cutHeight) / 2,
        cutWidth,
        cutHeight,
        0,
        0,
        picture.width,
        picture.height,
      );

      return picture.toDataURL('image/jpeg', 0.85);
    };

    const isCurrent = (run: number): boolean => life.open && run === attempt;
    /** Formats without a check digit count only when two pictures in a row agree. */
    const consider = (code: ScannedCode): void => {
      if (reviewing) {
        return;
      }
      if (!needsSecondLook(code.format) || candidate === code.text) {
        accept(code);
      }
      candidate = code.text;
    };
    const watch = async (current: number): Promise<void> => {
      while (isCurrent(current) && stream) {
        if (!reviewing && !waiting && video.readyState >= 2 && !document.hidden) {
          frames += 1;
          const [code] = await decode(capture(), false);
          if (!isCurrent(current)) {
            return;
          }
          if (code) {
            consider(code);
          }
        }
        await wait(PAUSE_BETWEEN_FRAMES);
      }
    };

    const stop = (): void => {
      attempt += 1;
      stopStream(stream);
      stream = null;
      video.srcObject = null;
      view.state('off');
    };
    let opening = false;
    const start = async (): Promise<void> => {
      if (opening || stream) {
        return;
      }
      opening = true;
      view.state('opening');
      if (!(await launch())) {
        view.state('off');
      }
      opening = false;
    };
    /** Tells whether the camera is on. */
    const launch = async (): Promise<boolean> => {
      const allowed = await ensurePermission('CAMERA');
      if (!life.open) {
        return false;
      }
      if (!allowed) {
        message.textContent = 'Sem permissão de câmera. Você ainda pode ler um código de uma imagem.';

        return false;
      }
      attempt += 1;
      const current = attempt;
      try {
        const opened = await picker.open(SIZE);
        if (!isCurrent(current)) {
          stopStream(opened);

          return false;
        }
        stream = opened;
      } catch (error) {
        message.textContent =
          errorName(error) === 'NotReadableError'
            ? 'A câmera está em uso por outro app.'
            : `A câmera não abriu (${errorName(error)}).`;

        return false;
      }
      const { track, current: camera } = picker;
      view.show(stream, Boolean(camera?.front));
      swap.hidden = picker.cameras.length < 2;
      swap.textContent = `Câmera: ${camera?.name ?? 'padrão'}`;
      const fresh = makeTorch();
      torch.replaceWith(fresh);
      torch = fresh;
      message.textContent = 'Aponte para o código';
      const abilities = track?.getCapabilities();
      if (abilities?.focusMode?.includes('continuous')) {
        track?.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => undefined);
      }
      torch.hidden = !abilities?.torch && !isSimulated;
      zoom.hidden = !abilities?.zoom;
      if (abilities?.zoom) {
        Object.assign(zoom, {
          min: Math.max(1, abilities.zoom.min),
          max: Math.min(LARGEST_ZOOM, abilities.zoom.max),
          step: 0.1,
        });
        zoom.value = '1';
      }
      void watch(current);

      return true;
    };

    const readFile = async (): Promise<void> => {
      const chosen = file.files?.[0];
      file.value = '';
      if (!chosen) {
        return;
      }
      try {
        const data = await toJpeg(chosen);
        while (waiting) {
          await wait(50);
        }
        const entries = (await decode(data, true)).map(remember);
        const [first] = entries;
        if (!first) {
          toast('Não achei código nessa imagem.');

          return;
        }
        if (entries.length > 1) {
          toast(`${entries.length} códigos achados, todos no histórico.`);
        }
        review(first);
      } catch {
        toast('Não consegui abrir essa imagem.');
      }
    };

    const openHistory = (): Close =>
      sheet('Histórico', (close) => {
        if (history.length === 0) {
          return [h('p', { class: 'note' }, 'Nenhum código lido ainda.'), button('Fechar', close)];
        }

        return [
          h(
            'div',
            { class: 'row' },
            button('Salvar CSV', () => saveText(`grkit-codigos-${Date.now()}.csv`, 'text/csv', toCsv(history))),
            button('Apagar tudo', () =>
              confirm('Apagar histórico?', `${history.length} códigos serão apagados.`, 'Apagar', () => {
                history = [];
                preferences.set('codes', history);
                showLatest();
                close();
              }),
            ),
          ),
          h(
            'div',
            { class: 'list' },
            history.map((entry) =>
              h(
                'button',
                {
                  onclick: () => {
                    close();
                    review(entry);
                  },
                },
                h(
                  'span',
                  { class: 'name' },
                  entry.text.slice(0, 90),
                  h(
                    'small',
                    {},
                    `${describe(entry.text, entry.format).title}, ${new Date(entry.time).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`,
                  ),
                ),
              ),
            ),
          ),
        ];
      });

    root.classList.add('fixed');
    root.append(
      view.box,
      zoom,
      file,
      swap,
      h(
        'div',
        { class: 'row' },
        torch,
        toggle('Vários', several, (on) => {
          several = on;
          preferences.set('codesSeveral', on);
          toast(on ? 'Lê um atrás do outro e guarda no histórico.' : 'Para e mostra cada código.');
        }),
      ),
      h(
        'div',
        { class: 'row' },
        button('Ler de imagem', () => file.click()),
        button('Histórico', openHistory),
      ),
    );
    view.box.classList.add('grow');
    view.box.append(latest);
    showLatest();
    life.native('pause', stop);
    life.native('resume', () => void start());
    life.onClose(stop);
    void start();
  },
};
