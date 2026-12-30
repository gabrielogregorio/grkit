import { SENSOR, ensurePermission, findSensor, native } from '../core/native.js';
import { Life, button, confirm, format, h, preferences, segmented, setWindow, sheet, toast, toggle } from '../core/ui.js';
import { Chart } from '../core/draw.js';
import { CameraPicker, cameraView } from '../core/cameras.js';
import { MorseReceiver, ToneReceiver, VibrationReceiver, encode, toSteps } from '../core/morse.js';
import { CHANNELS, MorseSender, TONE_HZ } from '../core/morse-sender.js';

const [COLUMNS, ROWS] = [24, 32];
const KEPT_MESSAGES = 100;
const SAMPLE_RATE = 44100;
const WAITING = { camera: 'Aponte para a luz que pisca. Procurando.', vibration: 'Encoste no celular que vibra, ou deixe os dois na mesma mesa.', sound: 'Escutando. Aproxime do som.' };
// Units of 0.1 ms. Short and fixed, so the lamp stands out and the camera does not adapt to each flash.
const EXPOSURES = [83, 20, 5];
const TOO_BRIGHT = 170;
const wordsPerMinute = (unit) => 1200 / unit;
const pretty = (code) => code.replace(/\./g, '•').replace(/-/g, '━');

export default {
  id: 'morse', title: 'Morse', icon: 'morse',
  mount(root, life) {
    setWindow({ keepOn: true });
    const options = { text: 'SOS', unit: 200, lamp: true, screen: false, sound: false, vibration: false, repeat: false, onlyTone: false, ...preferences.get('morse', {}) };
    let log = preferences.get('morseLog', []);
    const save = () => preferences.set('morse', options);

    // Camera: shared by the receiver and by the flash, because Android gives the flash to whoever holds the camera.
    let stream = null;
    let opening = false;
    let attempt = 0;
    let receiver = null;
    let exposure = 0;
    let lit = false;
    const picker = new CameraPicker(() => preferences.get('morseCamera', ''), (label) => preferences.set('morseCamera', label));
    const abilities = () => picker.track?.getCapabilities?.() || {};
    const adjust = () => {
      const settings = {};
      if (abilities().exposureMode?.includes('manual') && abilities().exposureTime) {
        Object.assign(settings, { exposureMode: 'manual', exposureTime: Math.max(abilities().exposureTime.min, EXPOSURES[exposure]) });
      }
      if (abilities().torch) {
        settings.torch = lit;
      }

      return picker.track?.applyConstraints({ advanced: [settings] }).catch(() => {});
    };
    const lamp = (on) => {
      lit = on;
      if (stream && abilities().torch) {
        adjust();

        return true;
      }

      return native.torch(on);
    };

    // Send
    const field = h('textarea', { class: 'field morse-text', rows: 2, maxlength: 500, 'aria-label': 'Texto para enviar', oninput: () => { options.text = field.value; save(); preview(); } });
    field.value = options.text;
    const signs = h('div', { class: 'morse-signs' });
    const facts = h('p', { class: 'note' });
    let words = [];
    const preview = () => {
      const coded = encode(options.text);
      words = coded.words;
      signs.replaceChildren(...words.flatMap((word, index) => [...(index ? [h('i', {}, '/')] : []), ...word.map(({ letter, code }) => h('span', {}, h('b', {}, letter), pretty(code)))]));
      const seconds = (toSteps(words).reduce((sum, { units }) => sum + units, 0) * options.unit) / 1000;
      facts.textContent = `Ponto de ${options.unit} ms, cerca de ${format(wordsPerMinute(options.unit))} palavras por minuto. Leva ${format(seconds)} s.${coded.skipped.length ? ` Sem código Morse: ${coded.skipped.join(' ')}` : ''}`;
      send.disabled = words.length === 0 && !sender.playing;
    };
    const sender = new MorseSender({
      lamp,
      onletter: (letter) => {
        signs.querySelector('.on')?.classList.remove('on');
        const current = signs.querySelectorAll('span')[letter];
        current?.classList.add('on');
        // Only the strip moves: the page may be showing what is being received.
        signs.scrollTop = current ? current.offsetTop - signs.offsetTop - 40 : 0;
      },
      onstop: () => {
        send.textContent = 'Enviar';
        send.classList.add('primary');
        signs.querySelectorAll('.on').forEach((letter) => letter.classList.remove('on'));
      },
    });
    const send = button('Enviar', () => {
      field.blur();
      if (sender.playing) {
        sender.stop();
      } else if (sender.start(words, options.unit, options, options.repeat)) {
        send.textContent = 'Parar';
        send.classList.remove('primary');
      }
    }, 'primary');
    const speed = h('input', { type: 'range', min: 80, max: 800, step: 10, value: options.unit, 'aria-label': 'Duração do ponto', oninput: () => { options.unit = Number(speed.value); save(); preview(); } });
    const option = (label, key) => toggle(label, options[key], (on) => { sender.stop(); options[key] = on; save(); });
    const release = () => { key.classList.remove('primary'); sender.stop(); };
    const key = h('button', { class: 'button morse-key', onpointerdown: (event) => {
      sender.stop();
      key.setPointerCapture(event.pointerId);
      key.classList.add('primary');
      sender.signal(true, 10000, options);
    }, onpointerup: release, onpointercancel: release }, 'Segure para sinalizar na mão');

    // Receive
    const view = cameraView(h);
    view.box.classList.add('morse-camera');
    const mark = h('div', { class: 'morse-spot', hidden: true });
    view.box.append(mark);
    const chart = new Chart(['accent'], { seconds: 6, minimumSpan: 40, digits: 0, floor: 0 });
    const status = h('p', { class: 'center', role: 'status' });
    const heard = h('div', { class: 'morse-heard' });
    const board = h('canvas', {});
    [board.width, board.height] = [COLUMNS * 2, ROWS * 2];
    const pen = board.getContext('2d', { willReadFrequently: true });
    pen.imageSmoothingQuality = 'medium';
    let fps = 0;
    let previous = 0;
    let bright = 0;
    // The gyroscope feels a phone motor far better than the accelerometer.
    const feeler = findSensor(SENSOR.gyroscope) || findSensor(SENSOR.accelerometer);
    let ear = null;
    let source = 'camera';
    /** From the page clock to the clock of the readings. */
    let clock = 0;
    const remember = (message) => {
      log = [{ ...message, time: Date.now() }, ...log].slice(0, KEPT_MESSAGES);
      preferences.set('morseLog', log);
      paintLog();
    };
    const paintLog = () => { latest.replaceChildren(...log.slice(0, 3).map((entry) => h('div', {}, h('span', { class: 'name' }, entry.text, h('small', {}, `${new Date(entry.time).toLocaleTimeString('pt-BR')}, ponto de ${entry.unit} ms`))))); };
    const latest = h('div', { class: 'list' });

    /** The picture as a small grid of brightness, keeping the brightest of each four points so a far lamp survives. */
    const gridOf = () => {
      pen.drawImage(view.video, 0, 0, board.width, board.height);
      const { data } = pen.getImageData(0, 0, board.width, board.height);
      const cells = new Uint8Array(COLUMNS * ROWS);
      let sum = 0;
      for (let i = 0; i < data.length / 4; i += 1) {
        const value = (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10;
        const cell = Math.floor(i / board.width / 2) * COLUMNS + Math.floor((i % board.width) / 2);
        cells[cell] = Math.max(cells[cell], value);
        sum += value;
      }
      bright += (sum / (data.length / 4) - bright) * 0.05;

      return cells;
    };
    const look = (current) => {
      if (!life.open || current !== attempt || !stream) {
        return;
      }
      view.video.requestVideoFrameCallback((now, frame) => {
        if (!life.open || current !== attempt || !stream) {
          return;
        }
        const time = frame.captureTime || now;
        fps += ((time > previous ? 1000 / (time - previous) : 0) - fps) * 0.05;
        previous = time;
        const value = receiver.frame(gridOf(), time);
        chart.add(time / 1000, [value]);
        if (bright > TOO_BRIGHT && exposure < EXPOSURES.length - 1) {
          // Daylight: shorten the exposure, or the lamp would vanish in white.
          exposure += 1;
          bright = 0;
          adjust();
        }
        look(current);
      });
    };
    const stopListening = () => {
      attempt += 1;
      ear?.close();
      ear = null;
      feel.textContent = 'Vibração';
      hear.textContent = 'Som';
      pitch.hidden = true;
      const hadLamp = lit;
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
      view.video.srcObject = null;
      view.state('off');
      if (receiver) {
        receiver.reader.finish();
        receiver = null;
      }
      view.box.hidden = true;
      chart.canvas.hidden = true;
      swap.hidden = true;
      listen.textContent = 'Câmera';
      if (hadLamp && sender.playing) {
        native.torch(true);
      }
    };
    const startListening = async () => {
      if (opening || stream) {
        return;
      }
      stopListening();
      opening = true;
      view.box.hidden = false;
      view.state('opening');
      attempt += 1;
      const current = attempt;
      try {
        if (!(await ensurePermission('CAMERA'))) {
          throw new Error('Sem permissão de câmera.');
        }
        native.torch(false);
        const opened = await picker.open({ width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 } });
        if (!life.open || current !== attempt) {
          opened.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = opened;
        receiver = new MorseReceiver(COLUMNS, ROWS, remember);
        clock = 0;
        source = 'camera';
        exposure = 0;
        bright = 0;
        chart.points = [];
        chart.canvas.hidden = false;
        view.show(stream, Boolean(picker.current?.front));
        swap.hidden = picker.cameras.length < 2;
        swap.textContent = `Lente: ${picker.current?.name || 'padrão'}`;
        listen.textContent = 'Parar de receber';
        await adjust();
        look(current);
      } catch (error) {
        view.box.hidden = true;
        toast(error.name === 'NotReadableError' ? 'A câmera está em uso por outro app.' : error.message || 'A câmera não abriu.');
      } finally {
        opening = false;
      }
    };
    const listen = button('Câmera', () => (stream ? stopListening() : startListening()));
    const feel = button('Vibração', () => {
      const wasOn = ear !== null && source === 'vibration';
      stopListening();
      if (wasOn) {
        return;
      }
      receiver = new VibrationReceiver(remember);
      ear = new Life();
      source = 'vibration';
      chart.points = [];
      chart.canvas.hidden = false;
      feel.textContent = 'Parar de receber';
      const { reader } = receiver;
      ear.sensor(feeler, 400, (vector, seconds) => {
        clock = seconds * 1000 - performance.now();
        if (receiver?.reader !== reader) {
          return;
        }
        const sample = receiver.reading(vector, seconds);
        if (sample) {
          chart.add(seconds, [sample.value]);
        }
      });
    });
    feel.hidden = !feeler;
    const pitch = segmented([[false, 'Qualquer tom'], [true, `Só o tom do GRKit (${TONE_HZ} Hz)`]], options.onlyTone, (only) => { options.onlyTone = only; save(); hear.click(); hear.click(); });
    pitch.hidden = true;
    const hear = button('Som', async () => {
      const wasOn = ear !== null && source === 'sound';
      stopListening();
      if (wasOn) {
        return;
      }
      const current = attempt;
      if (!(await ensurePermission('RECORD_AUDIO'))) {
        toast('Sem o microfone não dá para escutar.');
        return;
      }
      if (!life.open || current !== attempt) {
        return;
      }
      if (!native.micStart()) {
        toast('O microfone está ocupado por outro app.');
        return;
      }
      receiver = new ToneReceiver(SAMPLE_RATE, remember, options.onlyTone ? TONE_HZ : 0);
      ear = new Life();
      source = 'sound';
      ear.onClose(() => native.micStop());
      chart.points = [];
      chart.canvas.hidden = false;
      pitch.hidden = false;
      hear.textContent = 'Parar de receber';
      let last = '';
      ear.frame(() => {
        const text = native.micRead();
        const split = text.indexOf(',');
        const number = text.slice(0, split);
        if (split < 0 || number === last || !receiver) {
          return;
        }
        last = number;
        const samples = Float64Array.from(text.slice(split + 1).split(','), (value) => value / 32768);
        clock = ((Number(number) + 1) * samples.length * 1000) / SAMPLE_RATE - performance.now();
        receiver.block(samples, Number(number)).forEach(({ value, time }) => chart.add(time / 1000, [value]));
      });
    });
    const swap = button('Trocar', async () => {
      if (!opening && stream) {
        picker.chooseNext();
        stopListening();
        await startListening();
      }
    });
    const openLog = () => sheet('Mensagens recebidas', (close) => (log.length === 0 ? [h('p', { class: 'note' }, 'Nenhuma ainda.'), button('Fechar', close)] : [
      h('div', { class: 'row' },
        button('Copiar tudo', () => { native.copy(log.map((entry) => `${new Date(entry.time).toLocaleString('pt-BR')}  ${entry.text}`).join('\n')); toast('Copiado'); }),
        button('Apagar tudo', () => confirm('Apagar mensagens?', `${log.length} mensagens serão apagadas.`, 'Apagar', () => { log = []; preferences.set('morseLog', log); paintLog(); close(); }))),
      h('div', { class: 'list' }, log.map((entry) => h('div', {}, h('span', { class: 'name' }, entry.text, h('small', {}, `${new Date(entry.time).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' })}, ponto de ${entry.unit} ms`))))),
    ]));

    life.frame(() => {
      if (!receiver) {
        status.textContent = '';
        heard.hidden = true;
        return;
      }
      const { finder, slicer, reader, found } = receiver;
      const { text, code, unit } = reader.read(performance.now() + clock);
      heard.hidden = false;
      heard.replaceChildren(text || (reader.busy ? '' : '...'), h('i', {}, code ? ` ${pretty(code)}` : ''));
      status.textContent = !found ? WAITING[source]
        : reader.busy ? `Recebendo${unit ? `, ponto de ${format(unit)} ms` : ''}, ${{ vibration: 'pela vibração', sound: `tom de ${format(receiver.tone)} Hz`, camera: `${format(fps)} quadros por segundo` }[source]}` : 'Sinal achado. Esperando o próximo.';
      chart.mark = !found ? undefined : slicer.middle;
      chart.draw();
      if (!finder) {
        return;
      }
      mark.hidden = finder.spot === null;
      if (finder.spot !== null && view.video.videoWidth) {
        // The picture covers the box, so part of it is outside.
        const { clientWidth: width, clientHeight: height } = view.box;
        const scale = Math.max(width / view.video.videoWidth, height / view.video.videoHeight);
        const across = ((finder.spot % COLUMNS) + 0.5) / COLUMNS - 0.5;
        const down = (Math.floor(finder.spot / COLUMNS) + 0.5) / ROWS - 0.5;
        mark.style.left = `${width / 2 + (picker.current?.front ? -across : across) * view.video.videoWidth * scale}px`;
        mark.style.top = `${height / 2 + down * view.video.videoHeight * scale}px`;
        mark.classList.toggle('on', slicer.on);
      }
    });

    view.box.hidden = true;
    chart.canvas.hidden = true;
    swap.hidden = true;
    life.native('pause', () => { release(); stopListening(); });
    life.onClose(() => { release(); stopListening(); native.torch(false); });
    root.append(
      h('h2', { class: 'section' }, 'Enviar'), field, signs, h('label', { class: 'slider' }, h('span', {}, 'Rápido', h('span', {}, 'Devagar')), speed), facts,
      h('div', { class: 'modes' }, CHANNELS.map(([name, label]) => option(label, name))), option('Repetir', 'repeat'), send, key,
      h('h2', { class: 'section' }, 'Receber por'), view.box, status, heard, chart.canvas, h('div', { class: 'row' }, listen, hear, feel), pitch, h('div', { class: 'row' }, swap, button('Mensagens', openLog)), latest,
      h('p', { class: 'note' }, 'Dá para enviar e receber ao mesmo tempo. A velocidade de quem envia é descoberta sozinha: as primeiras letras podem mudar enquanto ele aprende. Apoie o celular e deixe a luz parada na imagem. A câmera também lê a tela de outro celular piscando.'),
      h('p', { class: 'note' }, 'A câmera vê até uns 30 quadros por segundo, então o ponto precisa durar pelo menos 100 ms. Com a câmera de trás, o reflexo do seu próprio flash também é lido: para conversar, use a frontal. Luz piscando pode causar crise em quem tem epilepsia fotossensível.'));
    preview();
    paintLog();
  },
};
