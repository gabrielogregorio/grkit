import { SENSOR, device, ensurePermission, findSensor, native, onNative } from '../core/native.js';
import { Life, button, confirm, format, h, overlay, preferences, setWindow, sheet, toast } from '../core/ui.js';
import { soundLevel, powerSpectrum } from '../core/math.js';
import { touchPaint } from './screens.js';
import { milliamps } from './device.js';

const VERDICTS = { pass: ['Passou', 'ok'], fail: ['Falhou', 'bad'], absent: ['Não tem', 'note'] };

/** Dialog for tests only a person can judge. `actions` are [label, handler] buttons that produce the stimulus. */
function ask(title, question, actions, finish, stop = () => {}) {
  sheet(title, (close) => {
    const judge = (verdict) => () => { finish(verdict); close(); };

    return [h('p', {}, question), h('div', { class: 'wrap' }, actions.map(([label, handler]) => button(label, handler))),
      h('div', { class: 'row' }, button('Falhou', judge('fail')), button('Funcionou', judge('pass'), 'primary'))];
  }, stop);
}

/** Dialog that passes by itself when `probe` sees the hardware react. */
function watch(title, instruction, probe, finish) {
  const life = new Life();
  const reading = h('p', { class: 'big', style: 'font-size:32px' }, '...');
  const close = sheet(title, (closeSheet) => [h('p', {}, instruction), reading, button('Falhou, não reage', () => { finish('fail'); closeSheet(); })], () => life.close());
  probe(life, (value) => { reading.textContent = value; }, (detail) => {
    if (life.open) {
      finish('pass', detail);
      native.vibrate(60, 200);
      reading.className = 'big ok';
      life.close();
      setTimeout(close, 900);
    }
  });
}

function sensorTest(type, title, instruction, unit, span) {
  return { id: `sensor${type}`, title, detail: 'Passa sozinho', run: (finish) => {
    if (!findSensor(type)) {
      finish('absent');
      return;
    }
    watch(title, instruction, (life, show, pass) => {
      let low = null;
      let high = null;
      const accepted = life.sensor(type, 50, (vector) => {
        const axes = vector.slice(0, 3);
        low = low ? low.map((value, axis) => Math.min(value, axes[axis])) : axes;
        high = high ? high.map((value, axis) => Math.max(value, axes[axis])) : axes;
        show(`${axes.map((value) => format(value, 1)).join('  ')} ${unit}`);
        if (high.every((value, axis) => value - low[axis] >= span)) {
          pass(`variou ${high.map((value, axis) => format(value - low[axis], 1)).join(' / ')} ${unit}`);
        }
      });
      if (!accepted) {
        show('sem acesso');
      }
    }, finish);
  } };
}

function cameraTest(id, title, facing) {
  return { id, title, detail: 'Você confere a imagem', run: async (finish) => {
    if (!(await ensurePermission('CAMERA'))) {
      toast('Sem permissão de câmera não dá para testar.');
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { exact: facing }, width: { ideal: 1920 } } });
    } catch (error) {
      toast(error.name === 'NotReadableError' ? 'A câmera está em uso por outro app.' : `A câmera não abriu (${error.name}).`);
      if (error.name !== 'NotReadableError') {
        finish('fail', error.name);
      }
      return;
    }
    const video = h('video', { autoplay: true, playsinline: true, muted: true });
    video.srcObject = stream;
    const screen = h('div', { class: 'full' }, video);
    const close = overlay(screen, () => stream.getTracks().forEach((track) => track.stop()));
    const judge = (verdict) => () => { finish(verdict, `${video.videoWidth} x ${video.videoHeight} na prévia`); close(); };
    screen.append(h('div', { class: 'row', style: 'position:absolute;left:16px;right:16px;bottom:calc(20px + var(--bottom))' }, button('Falhou', judge('fail')), button('Funcionou', judge('pass'), 'primary')));
  } };
}

const tone = (channel, earpiece = false) => () => native.playTone(600, 600, 1200, channel, earpiece);
const TESTS = [
  { id: 'touch', title: 'Toque na tela inteira', detail: 'Passa sozinho', run: (finish) => touchPaint((complete) => { if (complete) { finish('pass'); } }) },
  sensorTest(SENSOR.accelerometer, 'Acelerômetro', 'Vire o celular em todas as direções.', 'm/s²', 8),
  sensorTest(SENSOR.gyroscope, 'Giroscópio', 'Gire o celular nos três eixos.', 'rad/s', 2),
  sensorTest(SENSOR.magnetic, 'Magnetômetro', 'Desenhe um 8 no ar com o celular.', 'µT', 20),
  { id: 'light', title: 'Sensor de luz', detail: 'Passa sozinho', run: (finish) => (findSensor(SENSOR.light) ? watch('Sensor de luz', 'Cubra o topo da tela com a mão e depois descubra.', (life, show, pass) => {
    let low = Infinity;
    let high = 0;
    life.sensor(SENSOR.light, 20, ([lux]) => {
      low = Math.min(low, lux);
      high = Math.max(high, lux);
      show(`${format(lux)} lux`);
      if (high > 10 && low < high * 0.4) {
        pass(`de ${format(low)} a ${format(high)} lux`);
      }
    });
  }, finish) : finish('absent')) },
  { id: 'proximity', title: 'Proximidade', detail: 'Passa sozinho', run: (finish) => (findSensor(SENSOR.proximity) ? watch('Proximidade', 'Encoste a palma da mão no topo da tela e afaste.', (life, show, pass) => {
    const seen = new Set();
    life.sensor(SENSOR.proximity, 20, ([distance]) => {
      const isNear = distance < findSensor(SENSOR.proximity).range;
      seen.add(isNear);
      show(isNear ? 'perto' : 'longe');
      if (seen.size === 2) {
        pass();
      }
    });
  }, finish) : finish('absent')) },
  { id: 'speaker', title: 'Alto-falantes', detail: 'Você confere o som', run: (finish) => ask('Alto-falantes', 'Aumente o volume de mídia. Cada lado deve soar limpo, sem chiado.',
    [['Esquerdo', tone('left')], ['Direito', tone('right')], ['Varredura 50 Hz a 15 kHz', () => native.playTone(50, 15000, 8000, 'both', false)]], finish, () => native.stopTone()) },
  { id: 'earpiece', title: 'Alto-falante de ligação', detail: 'Você confere o som', run: (finish) => ask('Alto-falante de ligação', 'Leve o celular ao ouvido. O tom é baixo, como numa ligação.', [['Tocar', tone('both', true)]], finish, () => native.stopTone()) },
  { id: 'microphone', title: 'Microfone', detail: 'Passa sozinho', run: async (finish) => {
    if (!(await ensurePermission('RECORD_AUDIO'))) {
      toast('Sem permissão de microfone não dá para testar.');
      return;
    }
    const source = native.micStart();
    if (!source) {
      toast('O microfone está ocupado por outro app.');
      return;
    }
    watch('Microfone', 'Fique um segundo em silêncio e depois fale alto ou bata palma.', (life, show, pass) => {
      let quietest = Infinity;
      let lastBlock = '';
      life.onClose(() => native.micStop());
      life.every(60, () => {
        const [block, ...samples] = native.micRead().split(',');
        if (!block || block === lastBlock) {
          return;
        }
        lastBlock = block;
        const level = soundLevel(powerSpectrum(samples.map((value) => value / 32768)), 44100, false);
        quietest = Math.min(quietest, level);
        show(`${format(level)} dBFS`);
        if (level > quietest + 25) {
          pass(`subiu ${format(level - quietest)} dB`);
        }
      });
    }, finish);
  } },
  { id: 'vibration', title: 'Vibração', detail: 'Você confere', run: (finish) => ask('Vibração', 'As três forças devem ser diferentes.', [['Fraca', () => native.vibrate(500, 50)], ['Média', () => native.vibrate(500, 140)], ['Forte', () => native.vibrate(500, 255)]], finish) },
  { id: 'torch', title: 'Flash', detail: 'Você confere', run: (finish) => ask('Flash', 'A luz de trás deve acender e apagar.', [['Acender', () => native.torch(true)], ['Apagar', () => native.torch(false)]], finish, () => native.torch(false)) },
  cameraTest('cameraBack', 'Câmera de trás', 'environment'),
  cameraTest('cameraFront', 'Câmera da frente', 'user'),
  { id: 'volume', title: 'Botões de volume', detail: 'Passa sozinho', run: (finish) => watch('Botões de volume', 'Aperte volume + e volume -.', (life, show, pass) => {
    const pressed = new Set();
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
  }, finish) },
  { id: 'biometric', title: 'Biometria', detail: 'Passa sozinho', run: (finish) => {
    const off = onNative('biometric', (result) => {
      off();
      if (result === 'ok') {
        finish('pass');
      } else if (result !== 'cancel') {
        toast(result);
      }
    });
    native.biometric();
  } },
  { id: 'gps', title: 'GPS', detail: 'Passa sozinho, a céu aberto', run: async (finish) => {
    if (!(await ensurePermission('ACCESS_FINE_LOCATION'))) {
      toast('Sem permissão de localização não dá para testar.');
      return;
    }
    watch('GPS', 'Vá para perto da janela ou para fora. Pode levar um minuto.', (life, show, pass) => {
      native.gpsWanted(true);
      life.onClose(() => native.gpsWanted(false));
      life.every(700, () => {
        const state = JSON.parse(native.gpsState(false));
        show(state.enabled ? `${state.satellitesUsed || 0} de ${state.satellitesVisible || 0} satélites` : 'Localização desligada nos ajustes');
        if (state.fix && state.fix.ageMs < 5000 && state.fix.accuracy !== null) {
          pass(`± ${format(state.fix.accuracy)} m com ${state.satellitesUsed || 0} satélites`);
        }
      });
    }, finish);
  } },
  { id: 'charging', title: 'Carregamento', detail: 'Passa sozinho', run: (finish) => watch('Carregamento', 'Ligue o carregador (ou tire e ligue de novo).', (life, show, pass) => {
    life.every(700, () => {
      const battery = JSON.parse(native.battery());
      const current = milliamps(battery.current);
      show(`${format(current)} mA`);
      if (battery.plugged !== 0 && battery.status === 2) {
        pass(`${format(current)} mA a ${format(battery.voltage, 2)} V`);
      }
    });
  }, finish) },
];

export default {
  id: 'checkup', title: 'Check-up do celular', icon: 'checkup',
  mount(root) {
    setWindow({ keepOn: true });
    let results = preferences.get('checkup', {});
    const list = h('div', { class: 'list' });
    const summary = h('p', {});
    const run = (test) => test.run((verdict, detail = '') => {
      results = { ...results, [test.id]: { verdict, detail, at: Date.now() } };
      preferences.set('checkup', results);
      paint();
    });
    const paint = () => {
      const counted = (verdict) => TESTS.filter((test) => results[test.id]?.verdict === verdict).length;
      const pending = TESTS.filter((test) => !results[test.id]).length;
      summary.textContent = `${counted('pass')} passaram, ${counted('fail')} falharam, ${pending} por fazer`;
      list.replaceChildren(...TESTS.map((test) => {
        const result = results[test.id];
        const [label, tone] = result ? VERDICTS[result.verdict] : ['Testar', ''];

        return h('button', { onclick: () => run(test) }, h('span', { class: 'name' }, test.title, h('small', {}, result?.detail || test.detail)), h('span', { class: `value ${tone}` }, label));
      }));
    };
    paint();
    root.append(summary, button('Fazer o próximo', () => {
      const next = TESTS.find((test) => !results[test.id]);
      if (next) {
        run(next);
      } else {
        toast('Tudo testado. Toque em um item para repetir.');
      }
    }, 'primary'), list, h('div', { class: 'row' }, button('Recomeçar', () => confirm('Recomeçar o check-up?', 'Os resultados atuais somem.', 'Recomeçar', () => { results = {}; preferences.set('checkup', results); paint(); })),
      button('Exportar laudo', () => {
        const lines = TESTS.map((test) => `${test.title}: ${results[test.id] ? VERDICTS[results[test.id].verdict][0] : 'Não testado'}${results[test.id]?.detail ? ` (${results[test.id].detail})` : ''}`);
        const text = [`GRKit, check-up de ${device.manufacturer} ${device.model}, Android ${device.android}`, new Date().toLocaleString('pt-BR'), '', ...lines].join('\n');
        toast(native.export(`grkit-checkup-${Date.now()}.txt`, 'text/plain', text) ? 'Salvo em Downloads/GRKit' : 'Não consegui salvar.');
      })), h('p', { class: 'note' }, 'Bom para conferir um celular usado antes de comprar.'));
  },
};
