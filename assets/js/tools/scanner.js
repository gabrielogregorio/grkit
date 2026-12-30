import { ensurePermission, isSimulated, native } from '../core/native.js';
import { button, confirm, h, preferences, setWindow, sheet, toast, toggle } from '../core/ui.js';
import { CameraPicker, cameraView } from '../core/cameras.js';
import { describe, formatName, needsSecondLook } from '../core/codes.js';

const HISTORY_LIMIT = 300;
const PAUSE_BETWEEN_FRAMES = 90;
const REPEAT_AFTER = 2500;
const LONG_SIDE = 1280;
const SIZE = { width: { ideal: 1920 }, height: { ideal: 1080 } };

export default {
  id: 'scanner', title: 'Leitor de códigos', icon: 'scanner',
  mount(root, life) {
    setWindow({ keepOn: true });
    let history = preferences.get('codes', []);
    let several = preferences.get('codesSeveral', false);
    let stream = null;
    const picker = new CameraPicker(() => preferences.get('scannerCamera', ''), (label) => preferences.set('scannerCamera', label));
    let attempt = 0;
    let waiting = null;
    let reviewing = false;
    let frames = 0;
    let candidate = '';
    let last = { text: '', time: 0 };
    const picture = document.createElement('canvas');
    const pen = picture.getContext('2d', { willReadFrequently: true });
    const message = h('p', { class: 'scan-message' }, 'Abrindo a câmera');
    const view = cameraView(h, h('div', { class: 'scan-frame' }), message);
    const { video } = view;
    const latest = h('button', { class: 'scan-latest', hidden: true, onclick: () => review(history[0]) });
    const makeTorch = () => toggle('Luz', false, (on) => stream?.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }).catch(() => toast('Esta câmera não acende a luz.')));
    let torch = makeTorch();
    const swap = button('Câmera', () => {
      if (opening || picker.cameras.length < 2) {
        return;
      }
      picker.chooseNext();
      stop();
      message.textContent = 'Trocando de câmera';
      start();
    });
    swap.hidden = true;
    const zoom = h('input', { type: 'range', 'aria-label': 'Zoom', hidden: true, oninput: () => stream?.getVideoTracks()[0].applyConstraints({ advanced: [{ zoom: Number(zoom.value) }] }).catch(() => {}) });
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => readFile() });

    const decode = (data, thorough) => new Promise((resolve) => {
      waiting = resolve;
      native.scan(data, thorough);
    });
    life.native('codes', (payload) => {
      const resolve = waiting;
      waiting = null;
      resolve?.(JSON.parse(payload));
    });
    life.native('launch-failed', () => toast('Nenhum app no celular abre isso.'));

    const showLatest = () => {
      latest.hidden = history.length === 0;
      if (history.length) {
        latest.replaceChildren(h('b', {}, describe(history[0].text, history[0].format).title), h('span', {}, history[0].text));
      }
    };
    const remember = (code) => {
      const entry = { ...code, time: Date.now() };
      history = [entry, ...history.filter((old) => old.text !== code.text)].slice(0, HISTORY_LIMIT);
      preferences.set('codes', history);
      showLatest();

      return entry;
    };
    const accept = (code) => {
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

    const review = (entry) => {
      reviewing = true;
      const result = describe(entry.text, entry.format);
      sheet(result.title, (close) => [
        result.fields.length ? h('div', { class: 'list' }, result.fields.map(([name, value]) => h('div', {}, h('span', { class: 'name' }, name), h('span', { class: 'value' }, value)))) : null,
        h('p', { class: 'scan-text' }, entry.text),
        h('p', { class: 'note' }, `${formatName(entry.format)}, ${entry.text.length} caracteres`),
        result.link ? button(result.linkLabel, () => native.openLink(result.link), 'primary') : null,
        result.wifi ? button('Abrir redes Wi-Fi', () => native.openWifiSettings()) : null,
        button(result.copyLabel, () => { native.copy(result.copy); toast('Copiado'); }, result.link ? '' : 'primary'),
        h('div', { class: 'row' }, button('Compartilhar', () => native.shareText(entry.text)), button('Ler outro', close)),
      ].filter(Boolean), () => { reviewing = false; last = { text: entry.text, time: Date.now() }; });
    };

    const capture = () => {
      const width = video.videoWidth;
      const height = video.videoHeight;
      // Every other frame looks only at the middle in full detail, for small or dense codes.
      const close = frames % 2 === 1;
      const [cutWidth, cutHeight] = close ? [width * 0.6, height * 0.6] : [width, height];
      const scale = Math.min(1, LONG_SIDE / Math.max(cutWidth, cutHeight));
      picture.width = Math.round(cutWidth * scale);
      picture.height = Math.round(cutHeight * scale);
      pen.drawImage(video, (width - cutWidth) / 2, (height - cutHeight) / 2, cutWidth, cutHeight, 0, 0, picture.width, picture.height);

      return picture.toDataURL('image/jpeg', 0.85);
    };

    const watch = async (current) => {
      while (life.open && current === attempt && stream) {
        if (!reviewing && !waiting && video.readyState >= 2 && !document.hidden) {
          frames += 1;
          const [code] = await decode(capture(), false);
          if (!life.open || current !== attempt) {
            return;
          }
          if (code && !reviewing) {
            if (!needsSecondLook(code.format) || candidate === code.text) {
              accept(code);
            }
            candidate = code.text;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, PAUSE_BETWEEN_FRAMES));
      }
    };

    const stop = () => {
      attempt += 1;
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
      video.srcObject = null;
      view.state('off');
    };
    let opening = false;
    const start = async () => {
      if (opening || stream) {
        return;
      }
      opening = true;
      view.state('opening');
      await launch();
      if (!stream) {
        view.state('off');
      }
      opening = false;
    };
    const launch = async () => {
      const allowed = await ensurePermission('CAMERA');
      if (!life.open) {
        return;
      }
      if (!allowed) {
        message.textContent = 'Sem permissão de câmera. Você ainda pode ler um código de uma imagem.';
        return;
      }
      attempt += 1;
      const current = attempt;
      try {
        const opened = await picker.open(SIZE);
        if (!life.open || current !== attempt) {
          opened.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = opened;
      } catch (error) {
        message.textContent = error.name === 'NotReadableError' ? 'A câmera está em uso por outro app.' : `A câmera não abriu (${error.name}).`;
        return;
      }
      const { track, current: camera } = picker;
      view.show(stream, Boolean(camera?.front));
      swap.hidden = picker.cameras.length < 2;
      swap.textContent = `Câmera: ${camera?.name || 'padrão'}`;
      torch.replaceWith(torch = makeTorch());
      message.textContent = 'Aponte para o código';
      const abilities = track.getCapabilities?.() || {};
      if (abilities.focusMode?.includes('continuous')) {
        track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
      }
      torch.hidden = !abilities.torch && !isSimulated;
      zoom.hidden = !abilities.zoom;
      if (abilities.zoom) {
        Object.assign(zoom, { min: Math.max(1, abilities.zoom.min), max: Math.min(8, abilities.zoom.max), step: 0.1 });
        zoom.value = 1;
      }
      watch(current);
    };

    const readFile = async () => {
      const [chosen] = file.files;
      file.value = '';
      if (!chosen) {
        return;
      }
      try {
        const image = await createImageBitmap(chosen);
        const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
        const sheetOfImage = document.createElement('canvas');
        sheetOfImage.width = Math.round(image.width * scale);
        sheetOfImage.height = Math.round(image.height * scale);
        const brush = sheetOfImage.getContext('2d');
        brush.fillStyle = '#fff';
        brush.fillRect(0, 0, sheetOfImage.width, sheetOfImage.height);
        brush.drawImage(image, 0, 0, sheetOfImage.width, sheetOfImage.height);
        while (waiting) {
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
        const codes = await decode(sheetOfImage.toDataURL('image/jpeg', 0.92), true);
        if (codes.length === 0) {
          toast('Não achei código nessa imagem.');
        } else {
          const entries = codes.map(remember);
          if (entries.length > 1) {
            toast(`${entries.length} códigos achados, todos no histórico.`);
          }
          review(entries[0]);
        }
      } catch {
        toast('Não consegui abrir essa imagem.');
      }
    };

    const openHistory = () => sheet('Histórico', (close) => {
      if (history.length === 0) {
        return [h('p', { class: 'note' }, 'Nenhum código lido ainda.'), button('Fechar', close)];
      }
      const cell = (value) => `"${(/^[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

      return [
        h('div', { class: 'row' },
          button('Salvar CSV', () => native.export(`grkit-codigos-${Date.now()}.csv`, 'text/csv', `\ufeffdata;tipo;texto\n${history.map((entry) => `${new Date(entry.time).toLocaleString('sv')};${formatName(entry.format)};${cell(entry.text)}`).join('\n')}`)),
          button('Apagar tudo', () => confirm('Apagar histórico?', `${history.length} códigos serão apagados.`, 'Apagar', () => { history = []; preferences.set('codes', history); showLatest(); close(); }))),
        h('div', { class: 'list' }, history.map((entry) => h('button', { onclick: () => { close(); review(entry); } },
          h('span', { class: 'name' }, entry.text.slice(0, 90), h('small', {}, `${describe(entry.text, entry.format).title}, ${new Date(entry.time).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`))))),
      ];
    });

    root.classList.add('fixed');
    root.append(
      view.box, zoom, file,
      swap,
      h('div', { class: 'row' }, torch, toggle('Vários', several, (on) => { several = on; preferences.set('codesSeveral', on); toast(on ? 'Lê um atrás do outro e guarda no histórico.' : 'Para e mostra cada código.'); })),
      h('div', { class: 'row' }, button('Ler de imagem', () => file.click()), button('Histórico', openHistory)));
    view.box.classList.add('grow');
    view.box.append(latest);
    showLatest();
    life.native('pause', stop);
    life.native('resume', start);
    life.onClose(stop);
    start();
  },
};
