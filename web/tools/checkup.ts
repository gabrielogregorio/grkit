import { SENSOR, device, ensurePermission, findSensor, native, onNative, phone } from '../core/native.ts';
import { errorName } from '../core/errors.ts';
import { preferences, type CheckupResult } from '../core/settings.ts';
import { Life, button, confirm, format, h, overlay, setWindow, saveText, sheet, toast, type Tool } from '../core/ui.ts';
import { powerSpectrum, soundLevel } from '../core/math.ts';
import { MIC_RATE, readMicrophone } from '../core/microphone.ts';
import { stopStream } from '../core/cameras.ts';
import { axesOf, mapAxes } from '../core/vectors.ts';
import type { Close } from '../core/types.ts';
import { touchPaint } from './screens.ts';
import { milliamps } from './device.ts';

type Verdict = CheckupResult['verdict'];
type Finish = (verdict: Verdict, detail?: string) => void;
/** Watches the hardware, shows the reading and calls `pass` when it reacts. */
type Probe = (watching: {
  readonly life: Life;
  readonly show: (reading: string) => void;
  readonly pass: (detail?: string) => void;
}) => void;
interface Test {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly run: (finish: Finish) => void | Promise<void>;
}

const VERDICTS: Readonly<Record<Verdict, { readonly label: string; readonly tone: string }>> = {
  pass: { label: 'Passou', tone: 'ok' },
  fail: { label: 'Falhou', tone: 'bad' },
  absent: { label: 'Não tem', tone: 'note' },
};
const NOT_TESTED = { label: 'Testar', tone: '' };
const CHARGING = 2;
const FRESH_FIX_MS = 5000;

interface Question {
  readonly title: string;
  readonly question: string;
  readonly actions: readonly { readonly label: string; readonly act: () => void }[];
  readonly stop?: Close;
}

/** Dialog for tests only a person can judge. The actions produce the stimulus. */
function ask({ title, question, actions, stop }: Question, finish: Finish): void {
  sheet(
    title,
    (close) => {
      const judge = (verdict: Verdict) => () => {
        finish(verdict);
        close();
      };

      return [
        h('p', {}, question),
        h(
          'div',
          { class: 'wrap' },
          actions.map(({ label, act }) => button(label, act)),
        ),
        h('div', { class: 'row' }, button('Falhou', judge('fail')), button('Funcionou', judge('pass'), 'primary')),
      ];
    },
    stop,
  );
}

/** Dialog that passes by itself when `probe` sees the hardware react. */
function watch(title: string, instruction: string, probe: Probe, finish: Finish): void {
  const life = new Life();
  const reading = h('p', { class: 'big', style: 'font-size:32px' }, '...');
  const close = sheet(
    title,
    (closeSheet) => [
      h('p', {}, instruction),
      reading,
      button('Falhou, não reage', () => {
        finish('fail');
        closeSheet();
      }),
    ],
    () => life.close(),
  );
  const pass = (detail?: string): void => {
    if (life.open) {
      finish('pass', detail);
      native.vibrate(60, 200);
      reading.className = 'big ok';
      life.close();
      setTimeout(close, 900);
    }
  };
  probe({
    life,
    show: (value) => {
      reading.textContent = value;
    },
    pass,
  });
}

/** Passes when every axis has varied by at least `span`. */
function sensorTest(
  type: number,
  words: { readonly title: string; readonly instruction: string; readonly unit: string },
  span: number,
): Test {
  const { title, instruction, unit } = words;

  return {
    id: `sensor${type}`,
    title,
    detail: 'Passa sozinho',
    run: (finish) => {
      if (!findSensor(type)) {
        finish('absent');

        return;
      }
      watch(
        title,
        instruction,
        ({ life, show, pass }) => {
          let low = axesOf([Infinity, Infinity, Infinity]);
          let high = axesOf([-Infinity, -Infinity, -Infinity]);
          const accepted = life.sensor(type, 50, (vector) => {
            const axes = axesOf(vector);
            low = mapAxes(low, (value, axis) => Math.min(value, axes[axis]));
            high = mapAxes(high, (value, axis) => Math.max(value, axes[axis]));
            const varied = mapAxes(high, (value, axis) => value - low[axis]);
            show(`${axes.map((value) => format(value, 1)).join('  ')} ${unit}`);
            if (varied.every((value) => value >= span)) {
              pass(`variou ${varied.map((value) => format(value, 1)).join(' / ')} ${unit}`);
            }
          });
          if (!accepted) {
            show('sem acesso');
          }
        },
        finish,
      );
    },
  };
}

function cameraTest(id: string, title: string, facing: 'environment' | 'user'): Test {
  return {
    id,
    title,
    detail: 'Você confere a imagem',
    run: async (finish) => {
      if (!(await ensurePermission('CAMERA'))) {
        toast('Sem permissão de câmera não dá para testar.');

        return;
      }
      try {
        judgeCamera(
          await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { exact: facing }, width: { ideal: 1920 } },
          }),
          finish,
        );
      } catch (error) {
        if (errorName(error) === 'NotReadableError') {
          toast('A câmera está em uso por outro app.');
        } else {
          toast(`A câmera não abriu (${errorName(error)}).`);
          finish('fail', errorName(error));
        }
      }
    },
  };
}

function judgeCamera(stream: MediaStream, finish: Finish): void {
  const video = h('video', { autoplay: true, playsinline: true });
  video.muted = true;
  video.srcObject = stream;
  const screen = h('div', { class: 'full' }, video);
  const close = overlay(screen, () => stopStream(stream));
  const judge = (verdict: Verdict) => () => {
    finish(verdict, `${video.videoWidth} x ${video.videoHeight} na prévia`);
    close();
  };
  screen.append(
    h(
      'div',
      { class: 'row', style: 'position:absolute;left:16px;right:16px;bottom:calc(20px + var(--bottom))' },
      button('Falhou', judge('fail')),
      button('Funcionou', judge('pass'), 'primary'),
    ),
  );
}

const tone =
  (channel: 'left' | 'right' | 'both', earpiece = false) =>
  () =>
    native.playTone(600, 600, 1200, channel, earpiece);
const stopTone = (): void => native.stopTone();
function testLight(finish: Finish): void {
  if (!findSensor(SENSOR.light)) {
    finish('absent');

    return;
  }
  watch(
    'Sensor de luz',
    'Cubra o topo da tela com a mão e depois descubra.',
    ({ life, show, pass }) => {
      let low = Infinity;
      let high = 0;
      life.sensor(SENSOR.light, 20, ([lux = 0]) => {
        low = Math.min(low, lux);
        high = Math.max(high, lux);
        show(`${format(lux)} lux`);
        if (high > 10 && low < high * 0.4) {
          pass(`de ${format(low)} a ${format(high)} lux`);
        }
      });
    },
    finish,
  );
}

function testProximity(finish: Finish): void {
  const sensor = findSensor(SENSOR.proximity);
  if (!sensor) {
    finish('absent');

    return;
  }
  watch(
    'Proximidade',
    'Encoste a palma da mão no topo da tela e afaste.',
    ({ life, show, pass }) => {
      const seen = new Set<boolean>();
      life.sensor(sensor, 20, ([distance = 0]) => {
        const isNear = distance < (sensor.range ?? Infinity);
        seen.add(isNear);
        show(isNear ? 'perto' : 'longe');
        if (seen.size === 2) {
          pass();
        }
      });
    },
    finish,
  );
}

async function testMicrophone(finish: Finish): Promise<void> {
  if (!(await ensurePermission('RECORD_AUDIO'))) {
    toast('Sem permissão de microfone não dá para testar.');

    return;
  }
  if (!native.micStart()) {
    toast('O microfone está ocupado por outro app.');

    return;
  }
  watch(
    'Microfone',
    'Fique um segundo em silêncio e depois fale alto ou bata palma.',
    ({ life, show, pass }) => {
      let quietest = Infinity;
      let lastBlock = -1;
      life.onClose(() => native.micStop());
      life.every(60, () => {
        const block = readMicrophone();
        if (!block || block.number === lastBlock) {
          return;
        }
        lastBlock = block.number;
        const level = soundLevel(powerSpectrum(block.samples), MIC_RATE, false);
        quietest = Math.min(quietest, level);
        show(`${format(level)} dBFS`);
        if (level > quietest + 25) {
          pass(`subiu ${format(level - quietest)} dB`);
        }
      });
    },
    finish,
  );
}

function testVolumeKeys(finish: Finish): void {
  watch(
    'Botões de volume',
    'Aperte volume + e volume -.',
    ({ life, show, pass }) => {
      const pressed = new Set<string>();
      native.captureKeys(true);
      life.onClose(() => native.captureKeys(false));
      show('aguardando');
      life.native('key', (key) => {
        pressed.add(key);
        show(key === 'up' ? 'volume +' : 'volume -');
        if (pressed.size === 2) {
          pass();
        }
      });
    },
    finish,
  );
}

function testBiometric(finish: Finish): void {
  const off = onNative('biometric', (result) => {
    off();
    if (result === 'ok') {
      finish('pass');
    } else if (result !== 'cancel') {
      toast(result);
    }
  });
  native.biometric();
}

async function testGps(finish: Finish): Promise<void> {
  if (!(await ensurePermission('ACCESS_FINE_LOCATION'))) {
    toast('Sem permissão de localização não dá para testar.');

    return;
  }
  watch(
    'GPS',
    'Vá para perto da janela ou para fora. Pode levar um minuto.',
    ({ life, show, pass }) => {
      native.gpsWanted(true);
      life.onClose(() => native.gpsWanted(false));
      life.every(700, () => {
        const { enabled, fix, satellitesUsed, satellitesVisible } = phone.gpsState();
        show(enabled ? `${satellitesUsed} de ${satellitesVisible} satélites` : 'Localização desligada nos ajustes');
        if (fix && fix.ageMs < FRESH_FIX_MS && fix.accuracy !== null) {
          pass(`± ${format(fix.accuracy)} m com ${satellitesUsed} satélites`);
        }
      });
    },
    finish,
  );
}

function testCharging(finish: Finish): void {
  watch(
    'Carregamento',
    'Ligue o carregador (ou tire e ligue de novo).',
    ({ life, show, pass }) => {
      life.every(700, () => {
        const battery = phone.battery();
        const current = milliamps(battery.current);
        show(`${format(current)} mA`);
        if (battery.plugged && battery.status === CHARGING) {
          pass(`${format(current)} mA a ${format(battery.voltage, 2)} V`);
        }
      });
    },
    finish,
  );
}

const TESTS: readonly Test[] = [
  {
    id: 'touch',
    title: 'Toque na tela inteira',
    detail: 'Passa sozinho',
    run: (finish) =>
      touchPaint((complete) => {
        if (complete) {
          finish('pass');
        }
      }),
  },
  sensorTest(
    SENSOR.accelerometer,
    { title: 'Acelerômetro', instruction: 'Vire o celular em todas as direções.', unit: 'm/s²' },
    8,
  ),
  sensorTest(
    SENSOR.gyroscope,
    { title: 'Giroscópio', instruction: 'Gire o celular nos três eixos.', unit: 'rad/s' },
    2,
  ),
  sensorTest(
    SENSOR.magnetic,
    { title: 'Magnetômetro', instruction: 'Desenhe um 8 no ar com o celular.', unit: 'µT' },
    20,
  ),
  { id: 'light', title: 'Sensor de luz', detail: 'Passa sozinho', run: testLight },
  { id: 'proximity', title: 'Proximidade', detail: 'Passa sozinho', run: testProximity },
  {
    id: 'speaker',
    title: 'Alto-falantes',
    detail: 'Você confere o som',
    run: (finish) =>
      ask(
        {
          title: 'Alto-falantes',
          question: 'Aumente o volume de mídia. Cada lado deve soar limpo, sem chiado.',
          actions: [
            { label: 'Esquerdo', act: tone('left') },
            { label: 'Direito', act: tone('right') },
            { label: 'Varredura 50 Hz a 15 kHz', act: () => native.playTone(50, 15000, 8000, 'both', false) },
          ],
          stop: stopTone,
        },
        finish,
      ),
  },
  {
    id: 'earpiece',
    title: 'Alto-falante de ligação',
    detail: 'Você confere o som',
    run: (finish) =>
      ask(
        {
          title: 'Alto-falante de ligação',
          question: 'Leve o celular ao ouvido. O tom é baixo, como numa ligação.',
          actions: [{ label: 'Tocar', act: tone('both', true) }],
          stop: stopTone,
        },
        finish,
      ),
  },
  { id: 'microphone', title: 'Microfone', detail: 'Passa sozinho', run: testMicrophone },
  {
    id: 'vibration',
    title: 'Vibração',
    detail: 'Você confere',
    run: (finish) =>
      ask(
        {
          title: 'Vibração',
          question: 'As três forças devem ser diferentes.',
          actions: [
            { label: 'Fraca', act: () => native.vibrate(500, 50) },
            { label: 'Média', act: () => native.vibrate(500, 140) },
            { label: 'Forte', act: () => native.vibrate(500, 255) },
          ],
        },
        finish,
      ),
  },
  {
    id: 'torch',
    title: 'Flash',
    detail: 'Você confere',
    run: (finish) =>
      ask(
        {
          title: 'Flash',
          question: 'A luz de trás deve acender e apagar.',
          actions: [
            { label: 'Acender', act: () => void native.torch(true) },
            { label: 'Apagar', act: () => void native.torch(false) },
          ],
          stop: () => void native.torch(false),
        },
        finish,
      ),
  },
  cameraTest('cameraBack', 'Câmera de trás', 'environment'),
  cameraTest('cameraFront', 'Câmera da frente', 'user'),
  { id: 'volume', title: 'Botões de volume', detail: 'Passa sozinho', run: testVolumeKeys },
  { id: 'biometric', title: 'Biometria', detail: 'Passa sozinho', run: testBiometric },
  { id: 'gps', title: 'GPS', detail: 'Passa sozinho, a céu aberto', run: testGps },
  { id: 'charging', title: 'Carregamento', detail: 'Passa sozinho', run: testCharging },
];

function reportLine(title: string, result: CheckupResult | undefined): string {
  if (!result) {
    return `${title}: Não testado`;
  }

  return `${title}: ${VERDICTS[result.verdict].label}${result.detail && ` (${result.detail})`}`;
}

export const checkupTool: Tool = {
  id: 'checkup',
  title: 'Check-up do celular',
  icon: 'checkup',
  mount(root) {
    setWindow({ keepOn: true });
    let results = preferences.get('checkup');
    const list = h('div', { class: 'list' });
    const summary = h('p', {});
    const run = (test: Test): void =>
      void test.run((verdict, detail = '') => {
        results = { ...results, [test.id]: { verdict, detail } };
        preferences.set('checkup', results);
        paint();
      });
    const paint = (): void => {
      const counted = (verdict: Verdict): number =>
        TESTS.filter((test) => results[test.id]?.verdict === verdict).length;
      const pending = TESTS.filter((test) => !results[test.id]).length;
      summary.textContent = `${counted('pass')} passaram, ${counted('fail')} falharam, ${pending} por fazer`;
      list.replaceChildren(
        ...TESTS.map((test) => {
          const result = results[test.id];
          const detail = result === undefined || result.detail === '' ? test.detail : result.detail;
          const { label, tone: color } = result ? VERDICTS[result.verdict] : NOT_TESTED;

          return h(
            'button',
            { onclick: () => run(test) },
            h('span', { class: 'name' }, test.title, h('small', {}, detail)),
            h('span', { class: `value ${color}` }, label),
          );
        }),
      );
    };
    paint();
    root.append(
      summary,
      button(
        'Fazer o próximo',
        () => {
          const next = TESTS.find((test) => !results[test.id]);
          if (next) {
            run(next);
          } else {
            toast('Tudo testado. Toque em um item para repetir.');
          }
        },
        'primary',
      ),
      list,
      h(
        'div',
        { class: 'row' },
        button('Recomeçar', () =>
          confirm('Recomeçar o check-up?', 'Os resultados atuais somem.', 'Recomeçar', () => {
            results = {};
            preferences.set('checkup', results);
            paint();
          }),
        ),
        button('Exportar laudo', () => {
          const lines = TESTS.map(({ id, title }) => reportLine(title, results[id]));
          const text = [
            `GRKit, check-up de ${device.manufacturer} ${device.model}, Android ${device.android}`,
            new Date().toLocaleString('pt-BR'),
            '',
            ...lines,
          ].join('\n');
          saveText(`grkit-checkup-${Date.now()}.txt`, 'text/plain', text);
        }),
      ),
      h('p', { class: 'note' }, 'Bom para conferir um celular usado antes de comprar.'),
    );
  },
};
