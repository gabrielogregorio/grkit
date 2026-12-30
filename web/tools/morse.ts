import { MIC_RATE, readMicrophone } from '../core/microphone.ts';
import { SENSOR, ensurePermission, findSensor, native } from '../core/native.ts';
import { preferences } from '../core/settings.ts';
import { Life, button, confirm, format, h, segmented, setWindow, sheet, toast, toggle, type Tool } from '../core/ui.ts';
import { Chart, context2d } from '../core/draw.ts';
import { CameraPicker, cameraView, stopStream } from '../core/cameras.ts';
import {
  MorseReceiver,
  ToneReceiver,
  VibrationReceiver,
  encode,
  toSteps,
  type Message,
  type Word,
} from '../core/morse.ts';
import { CHANNELS, MorseSender, TONE_HZ } from '../core/morse-sender.ts';
import { errorMessage, errorName } from '../core/errors.ts';
import type { Close } from '../core/types.ts';
import { at, axesOf } from '../core/vectors.ts';

const [COLUMNS, ROWS] = [24, 32];
const KEPT_MESSAGES = 100;
const WAITING = {
  camera: 'Aponte para a luz que pisca. Procurando.',
  vibration: 'Encoste no celular que vibra, ou deixe os dois na mesma mesa.',
  sound: 'Escutando. Aproxime do som.',
};
// Units of 0.1 ms. Short and fixed, so the lamp stands out and the camera does not adapt to each flash.
const EXPOSURES = [83, 20, 5];
const TOO_BRIGHT = 170;
const HELD_KEY_MS = 10000;

type Listening =
  | { readonly source: 'camera'; readonly receiver: MorseReceiver }
  | { readonly source: 'vibration'; readonly receiver: VibrationReceiver }
  | { readonly source: 'sound'; readonly receiver: ToneReceiver };

const wordsPerMinute = (unit: number): number => 1200 / unit;
const pretty = (code: string): string => code.replace(/\./g, '•').replace(/-/g, '━');

export const morseTool: Tool = {
  id: 'morse',
  title: 'Morse',
  icon: 'morse',
  mount(root, life) {
    setWindow({ keepOn: true });
    const options = preferences.get('morse');
    let log = preferences.get('morseLog');
    const save = (): void => preferences.set('morse', options);

    // Camera: shared by the receiver and by the flash, because Android gives the flash to whoever holds the camera.
    let stream: MediaStream | null = null;
    let opening = false;
    let attempt = 0;
    let listening: Listening | null = null;
    let exposure = 0;
    let lit = false;
    const picker = new CameraPicker(
      () => preferences.get('morseCamera'),
      (label) => preferences.set('morseCamera', label),
    );
    const adjust = async (): Promise<void> => {
      const abilities = picker.track?.getCapabilities();
      const settings: MediaTrackConstraintSet = {};
      if (abilities?.exposureMode?.includes('manual') && abilities.exposureTime) {
        settings.exposureMode = 'manual';
        settings.exposureTime = Math.max(abilities.exposureTime.min, at(EXPOSURES, exposure));
      }
      if (abilities?.torch) {
        settings.torch = lit;
      }
      await picker.track?.applyConstraints({ advanced: [settings] }).catch(() => undefined);
    };
    const lamp = (on: boolean): boolean => {
      lit = on;
      if (stream && picker.track?.getCapabilities().torch) {
        void adjust();

        return true;
      }

      return native.torch(on);
    };

    // Send
    const field = h('textarea', {
      class: 'field morse-text',
      rows: 2,
      maxlength: 500,
      'aria-label': 'Texto para enviar',
      oninput: () => {
        options.text = field.value;
        save();
        preview();
      },
    });
    field.value = options.text;
    const signs = h('div', { class: 'morse-signs' });
    const facts = h('p', { class: 'note' });
    let words: readonly Word[] = [];
    const preview = (): void => {
      const coded = encode(options.text);
      words = coded.words;
      signs.replaceChildren(
        ...words.flatMap((word, index) => [
          ...(index ? [h('i', {}, '/')] : []),
          ...word.map(({ letter, code }) => h('span', {}, h('b', {}, letter), pretty(code))),
        ]),
      );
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
    const send = button(
      'Enviar',
      () => {
        field.blur();
        if (sender.playing) {
          sender.stop();
        } else if (sender.start(words, options.unit, options, options.repeat)) {
          send.textContent = 'Parar';
          send.classList.remove('primary');
        }
      },
      'primary',
    );
    const speed = h('input', {
      type: 'range',
      min: 80,
      max: 800,
      step: 10,
      value: options.unit,
      'aria-label': 'Duração do ponto',
      oninput: () => {
        options.unit = Number(speed.value);
        save();
        preview();
      },
    });
    const option = (label: string, key: 'lamp' | 'screen' | 'sound' | 'vibration' | 'repeat'): HTMLElement =>
      toggle(label, options[key], (on) => {
        sender.stop();
        options[key] = on;
        save();
      });
    const release = (): void => {
      key.classList.remove('primary');
      sender.stop();
    };
    const key = h(
      'button',
      {
        class: 'button morse-key',
        onpointerdown: (event: PointerEvent) => {
          sender.stop();
          key.setPointerCapture(event.pointerId);
          key.classList.add('primary');
          sender.signal(true, HELD_KEY_MS, options);
        },
        onpointerup: release,
        onpointercancel: release,
      },
      'Segure para sinalizar na mão',
    );

    // Receive
    const view = cameraView();
    view.box.classList.add('morse-camera');
    const mark = h('div', { class: 'morse-spot', hidden: true });
    view.box.append(mark);
    const chart = new Chart(['accent'], { seconds: 6, minimumSpan: 40, digits: 0, floor: 0 });
    const status = h('p', { class: 'center', role: 'status' });
    const heard = h('div', { class: 'morse-heard' });
    const board = h('canvas', {});
    [board.width, board.height] = [COLUMNS * 2, ROWS * 2];
    const pen = context2d(board, { willReadFrequently: true });
    pen.imageSmoothingQuality = 'medium';
    let fps = 0;
    let previous = 0;
    let bright = 0;
    // The gyroscope feels a phone motor far better than the accelerometer.
    const feeler = findSensor(SENSOR.gyroscope) ?? findSensor(SENSOR.accelerometer);
    let ear: Life | null = null;
    /** From the page clock to the clock of the readings. */
    let clock = 0;
    const remember = (message: Message): void => {
      log = [{ ...message, time: Date.now() }, ...log].slice(0, KEPT_MESSAGES);
      preferences.set('morseLog', log);
      paintLog();
    };
    const paintLog = (): void => {
      latest.replaceChildren(
        ...log
          .slice(0, 3)
          .map((entry) =>
            h(
              'div',
              {},
              h(
                'span',
                { class: 'name' },
                entry.text,
                h('small', {}, `${new Date(entry.time).toLocaleTimeString('pt-BR')}, ponto de ${entry.unit} ms`),
              ),
            ),
          ),
      );
    };
    const latest = h('div', { class: 'list' });

    /** The picture as a small grid of brightness, keeping the brightest of each four points so a far lamp survives. */
    const gridOf = (): Uint8Array => {
      pen.drawImage(view.video, 0, 0, board.width, board.height);
      const { data } = pen.getImageData(0, 0, board.width, board.height);
      const cells = new Uint8Array(COLUMNS * ROWS);
      let sum = 0;
      for (let i = 0; i < data.length / 4; i += 1) {
        const value = (at(data, i * 4) * 3 + at(data, i * 4 + 1) * 6 + at(data, i * 4 + 2)) / 10;
        const cell = Math.floor(i / board.width / 2) * COLUMNS + Math.floor((i % board.width) / 2);
        cells[cell] = Math.max(at(cells, cell), value);
        sum += value;
      }
      bright += (sum / (data.length / 4) - bright) * 0.05;

      return cells;
    };
    const look = (receiver: MorseReceiver, current: number): void => {
      if (!life.open || current !== attempt || !stream) {
        return;
      }
      view.video.requestVideoFrameCallback((now, frame) => {
        if (!life.open || current !== attempt || !stream) {
          return;
        }
        const time = frame.captureTime ?? now;
        fps += ((time > previous ? 1000 / (time - previous) : 0) - fps) * 0.05;
        previous = time;
        const value = receiver.frame(gridOf(), time);
        chart.add(time / 1000, [value]);
        if (bright > TOO_BRIGHT && exposure < EXPOSURES.length - 1) {
          // Daylight: shorten the exposure, or the lamp would vanish in white.
          exposure += 1;
          bright = 0;
          void adjust();
        }
        look(receiver, current);
      });
    };
    const stopListening = (): void => {
      attempt += 1;
      ear?.close();
      ear = null;
      feel.textContent = 'Vibração';
      hear.textContent = 'Som';
      pitch.hidden = true;
      const hadLamp = lit;
      stopStream(stream);
      stream = null;
      view.video.srcObject = null;
      view.state('off');
      listening?.receiver.reader.finish();
      listening = null;
      view.box.hidden = true;
      chart.canvas.hidden = true;
      swap.hidden = true;
      listen.textContent = 'Câmera';
      if (hadLamp && sender.playing) {
        native.torch(true);
      }
    };
    const startListening = async (): Promise<void> => {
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
          stopStream(opened);

          return;
        }
        stream = opened;
        const receiver = new MorseReceiver(COLUMNS, ROWS, remember);
        listening = { source: 'camera', receiver };
        clock = 0;
        exposure = 0;
        bright = 0;
        chart.clear();
        chart.canvas.hidden = false;
        view.show(stream, Boolean(picker.current?.front));
        swap.hidden = picker.cameras.length < 2;
        swap.textContent = `Lente: ${picker.current?.name ?? 'padrão'}`;
        listen.textContent = 'Parar de receber';
        await adjust();
        look(receiver, current);
      } catch (error) {
        view.box.hidden = true;
        toast(
          errorName(error) === 'NotReadableError'
            ? 'A câmera está em uso por outro app.'
            : errorMessage(error) || 'A câmera não abriu.',
        );
      } finally {
        opening = false;
      }
    };
    const listen = button('Câmera', () => {
      if (stream) {
        stopListening();
      } else {
        void startListening();
      }
    });
    const feel = button('Vibração', () => {
      const wasOn = listening?.source === 'vibration';
      stopListening();
      if (wasOn || !feeler) {
        return;
      }
      const receiver = new VibrationReceiver(remember);
      listening = { source: 'vibration', receiver };
      ear = new Life();
      chart.clear();
      chart.canvas.hidden = false;
      feel.textContent = 'Parar de receber';
      ear.sensor(feeler, 400, (vector, seconds) => {
        clock = seconds * 1000 - performance.now();
        const sample = receiver.reading(axesOf(vector), seconds);
        if (sample) {
          chart.add(seconds, [sample.value]);
        }
      });
    });
    feel.hidden = !feeler;
    const pitch = segmented<boolean>(
      [
        [false, 'Qualquer tom'],
        [true, `Só o tom do GRKit (${TONE_HZ} Hz)`],
      ],
      options.onlyTone,
      (only) => {
        options.onlyTone = only;
        save();
        stopListening();
        void listenToSound();
      },
    );
    pitch.hidden = true;
    const listenToSound = async (): Promise<void> => {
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
      const receiver = new ToneReceiver(MIC_RATE, remember, options.onlyTone ? TONE_HZ : 0);
      listening = { source: 'sound', receiver };
      ear = new Life();
      ear.onClose(() => native.micStop());
      chart.clear();
      chart.canvas.hidden = false;
      pitch.hidden = false;
      hear.textContent = 'Parar de receber';
      let last = -1;
      ear.frame(() => {
        const block = readMicrophone();
        if (!block || block.number === last) {
          return;
        }
        last = block.number;
        clock = ((block.number + 1) * block.samples.length * 1000) / MIC_RATE - performance.now();
        receiver.block(block.samples, block.number).forEach(({ value, time }) => chart.add(time / 1000, [value]));
      });
    };
    const hear = button('Som', () => {
      const wasOn = listening?.source === 'sound';
      stopListening();
      if (!wasOn) {
        void listenToSound();
      }
    });
    const swap = button('Trocar', () => {
      if (!opening && stream) {
        picker.chooseNext();
        stopListening();
        void startListening();
      }
    });
    const openLog = (): Close =>
      sheet('Mensagens recebidas', (close) =>
        log.length === 0
          ? [h('p', { class: 'note' }, 'Nenhuma ainda.'), button('Fechar', close)]
          : [
              h(
                'div',
                { class: 'row' },
                button('Copiar tudo', () => {
                  native.copy(
                    log.map((entry) => `${new Date(entry.time).toLocaleString('pt-BR')}  ${entry.text}`).join('\n'),
                  );
                  toast('Copiado');
                }),
                button('Apagar tudo', () =>
                  confirm('Apagar mensagens?', `${log.length} mensagens serão apagadas.`, 'Apagar', () => {
                    log = [];
                    preferences.set('morseLog', log);
                    paintLog();
                    close();
                  }),
                ),
              ),
              h(
                'div',
                { class: 'list' },
                log.map((entry) =>
                  h(
                    'div',
                    {},
                    h(
                      'span',
                      { class: 'name' },
                      entry.text,
                      h(
                        'small',
                        {},
                        `${new Date(entry.time).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' })}, ponto de ${entry.unit} ms`,
                      ),
                    ),
                  ),
                ),
              ),
            ],
      );

    const signalText = (active: Listening): string => {
      switch (active.source) {
        case 'vibration':
          return 'pela vibração';
        case 'sound':
          return `tom de ${format(active.receiver.tone)} Hz`;
        case 'camera':
          return `${format(fps)} quadros por segundo`;
      }
    };
    const statusText = (active: Listening, unit: number): string => {
      if (!active.receiver.found) {
        return WAITING[active.source];
      }
      if (!active.receiver.reader.busy) {
        return 'Sinal achado. Esperando o próximo.';
      }

      return `Recebendo${unit ? `, ponto de ${format(unit)} ms` : ''}, ${signalText(active)}`;
    };
    /** Puts the mark over the lamp. The picture covers the box, so part of it is outside. */
    const placeMark = (spot: number | null, on: boolean): void => {
      const { videoWidth, videoHeight } = view.video;
      mark.hidden = spot === null;
      if (spot === null || !videoWidth) {
        return;
      }
      const { clientWidth: width, clientHeight: height } = view.box;
      const scale = Math.max(width / videoWidth, height / videoHeight);
      const across = ((spot % COLUMNS) + 0.5) / COLUMNS - 0.5;
      const down = (Math.floor(spot / COLUMNS) + 0.5) / ROWS - 0.5;
      mark.style.left = `${width / 2 + (picker.current?.front ? -across : across) * videoWidth * scale}px`;
      mark.style.top = `${height / 2 + down * videoHeight * scale}px`;
      mark.classList.toggle('on', on);
    };
    life.frame(() => {
      heard.hidden = !listening;
      if (!listening) {
        status.textContent = '';

        return;
      }
      const { slicer, reader, found } = listening.receiver;
      const { text, code, unit } = reader.read(performance.now() + clock);
      const idle = reader.busy ? '' : '...';
      heard.replaceChildren(text || idle, h('i', {}, code ? ` ${pretty(code)}` : ''));
      status.textContent = statusText(listening, unit);
      chart.mark = found ? slicer.middle : undefined;
      chart.draw();
      if (listening.source === 'camera') {
        placeMark(listening.receiver.spot, slicer.on);
      }
    });

    view.box.hidden = true;
    chart.canvas.hidden = true;
    swap.hidden = true;
    life.native('pause', () => {
      release();
      stopListening();
    });
    life.onClose(() => {
      release();
      stopListening();
      native.torch(false);
    });
    root.append(
      h('h2', { class: 'section' }, 'Enviar'),
      field,
      signs,
      h('label', { class: 'slider' }, h('span', {}, 'Rápido', h('span', {}, 'Devagar')), speed),
      facts,
      h(
        'div',
        { class: 'modes' },
        CHANNELS.map(({ name, label }) => option(label, name)),
      ),
      option('Repetir', 'repeat'),
      send,
      key,
      h('h2', { class: 'section' }, 'Receber por'),
      view.box,
      status,
      heard,
      chart.canvas,
      h('div', { class: 'row' }, listen, hear, feel),
      pitch,
      h('div', { class: 'row' }, swap, button('Mensagens', openLog)),
      latest,
      h(
        'p',
        { class: 'note' },
        'Dá para enviar e receber ao mesmo tempo. A velocidade de quem envia é descoberta sozinha: as primeiras letras podem mudar enquanto ele aprende. Apoie o celular e deixe a luz parada na imagem. A câmera também lê a tela de outro celular piscando.',
      ),
      h(
        'p',
        { class: 'note' },
        'A câmera vê até uns 30 quadros por segundo, então o ponto precisa durar pelo menos 100 ms. Com a câmera de trás, o reflexo do seu próprio flash também é lido: para conversar, use a frontal. Luz piscando pode causar crise em quem tem epilepsia fotossensível.',
      ),
    );
    preview();
    paintLog();
  },
};
