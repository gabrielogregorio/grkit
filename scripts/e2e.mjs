// End-to-end test on the connected phone, through the WebView debugger. Usage: ./build.sh e2e [part of a test name]
// Settings and history are saved before and put back at the end. Needs the phone unlocked with GRKit on screen.
import { execFileSync } from 'node:child_process';

const PORT = Number(process.env.E2E_PORT || 9334);
const LONGEST_SECONDS = 75;
const PHONE_ONLY = 'skipped: needs a real phone';
const filter = process.argv[2] || '';
const adb = (...parts) => execFileSync('adb', parts, { encoding: 'utf8' }).trim();
if (!adb('shell', 'dumpsys window | grep mCurrentFocus').includes('com.grkit.app')) {
  console.error('GRKit is not on screen. Open it on the phone: this test never takes the screen from another app.');
  process.exit(2);
}
const real = adb('shell', 'getprop', 'ro.kernel.qemu') !== '1';
adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${adb('shell', 'pidof', 'com.grkit.app')}`);
const [page] = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve) => { socket.onopen = resolve; });
const waiting = new Map();
const problems = [];
let counter = 0;
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    waiting.get(message.id)?.(message);
  } else if (message.method === 'Runtime.exceptionThrown') {
    problems.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
  } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    problems.push(message.params.args.map((part) => part.description || part.value).join(' '));
  }
};
const send = (method, params = {}) => new Promise((resolve) => { counter += 1; waiting.set(counter, resolve); socket.send(JSON.stringify({ id: counter, method, params })); });
const run = async (action, ...values) => {
  const { result } = await send('Runtime.evaluate', { expression: `(${action})(...${JSON.stringify(values)})`, awaitPromise: true, returnByValue: true, userGesture: true });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  }

  return result.result.value;
};
const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const until = async (what, seconds, action, ...values) => {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await pause(200)) {
    const value = await run(action, ...values);
    if (value) {
      return value;
    }
  }
  throw new Error(`waited ${seconds} s for: ${what}`);
};
const check = (condition, label) => { if (!condition) { throw new Error(label); } };
const open = async (id) => { await run((tool) => window.__open(tool), id); await pause(400); };
const press = (label) => run((text) => {
  const found = [...document.querySelectorAll('button')].filter((button) => button.textContent.startsWith(text) && button.offsetParent !== null).pop();
  if (!found) {
    throw new Error(`no button "${text}"`);
  }
  found.click();
}, label);

async function sendMorse(text, unit, channel, source) {
  await run((sent, dot, name) => {
    localStorage.setItem('grkit.morse', JSON.stringify({ text: sent, unit: dot, lamp: false, screen: false, sound: false, vibration: false, repeat: false, onlyTone: true, [name]: true }));
    localStorage.setItem('grkit.morseLog', '[]');
  }, text, unit, channel);
  await open('morse');
  await press(source);
  await pause(2500);
  await press('Enviar');
  const heard = await until(`"${text}" by ${channel}`, (text.length * 12 * unit) / 1000 + 12, (wanted, music) => {
    // Music in the room may leave messages of its own, before or around the one that was sent.
    const all = JSON.parse(localStorage.getItem('grkit.morseLog')).map((entry) => entry.text);

    return music ? all.find((message) => message.includes(wanted)) : all[0];
  }, text, channel === 'sound');
  await open(null);
  check(channel === 'sound' ? heard.includes(text) : heard === text, `sent "${text}", read "${heard}"`);
}

const tests = {
  'every tool opens without error': async () => {
    await open(null);
    const names = await run(() => [...document.querySelectorAll('.tools button')].map((button) => button.textContent));
    check(names.length >= 25, `only ${names.length} tools`);
    for (const name of names) {
      await run((text) => [...document.querySelectorAll('.tools button')].find((button) => button.textContent === text).click(), name);
      await pause(350);
      const broken = await run(() => document.body.textContent.includes('Esta ferramenta não abriu') || !document.querySelector('.body')?.children.length);
      check(!broken, `${name} did not open`);
      check(await run(() => window.__back()), `${name} has no way back`);
    }
  },
  'grid keeps its scroll': async () => {
    await open(null);
    const before = await run(async () => { const body = document.querySelector('.body'); body.scrollTop = 300; await new Promise((done) => setTimeout(done, 200)); return body.scrollTop; });
    await run(() => [...document.querySelectorAll('.tools button')].find((button) => button.textContent === 'Conversor').click());
    await run(() => window.__back());
    const after = await run(() => document.querySelector('.body').scrollTop);
    check(before > 0 && Math.abs(before - after) <= 1, `scroll was ${before}, came back at ${after}`);
  },
  'metal finds a reference and restores its defaults': async () => {
    await open('metal');
    await until('reference', 10, () => /Nada|Metal/.test(document.querySelector('p[role=status]').textContent));
    await press('+ 1');
    check(await run(() => JSON.parse(localStorage.getItem('grkit.metal')).threshold !== 15), 'limit did not change');
    await press('Voltar ao padrão');
    check(await run(() => JSON.parse(localStorage.getItem('grkit.metal')).threshold === 15), 'default did not come back');
  },
  'seismograph records a simulated quake': async () => {
    await run(() => localStorage.setItem('grkit.quakes', '[]'));
    await open('seismo');
    await until('sensor ready', 12, () => !document.querySelector('.seismo-status').textContent.startsWith('Preparando'));
    await press('Simular');
    await press('Forte');
    const quake = await until('record', 45, () => JSON.parse(localStorage.getItem('grkit.quakes')).find((event) => event.simulated));
    check(quake.peak > 1 && quake.peak < 5, `peak ${quake.peak}`);
  },
  'code reader opens each camera': async () => {
    await open('scanner');
    const names = new Set();
    for (let i = 0; i < 3; i += 1) {
      await until('picture', 15, () => document.querySelector('.scanner').dataset.camera === 'live');
      names.add(await run(() => [...document.querySelectorAll('button')].find((button) => button.textContent.startsWith('Câmera:')).textContent));
      await press('Câmera:');
      await pause(300);
    }
    check(names.size >= (real ? 3 : 2), `cameras: ${[...names].join(', ')}`);
  },
  'sound meter hears the room': async () => {
    if (!real) {
      return PHONE_ONLY;
    }
    await run(() => localStorage.setItem('grkit.soundMode', '"level"'));
    await open('sound');
    await until('level', 5, () => Number.parseInt(document.querySelector('.big').textContent, 10) > 0);

    return '';
  },
  'morse by flash and camera': () => (real ? sendMorse('OI', 150, 'lamp', 'Câmera') : PHONE_ONLY),
  'morse by vibration': () => (real ? sendMorse('SOS', 200, 'vibration', 'Vibração') : PHONE_ONLY),
  'morse by sound': () => (real ? sendMorse('OI 5', 100, 'sound', 'Som') : PHONE_ONLY),
  'morse by screen lights it and lets go': async () => {
    await run(() => localStorage.setItem('grkit.morse', JSON.stringify({ text: 'E', unit: 200, lamp: false, screen: true, repeat: true })));
    await open('morse');
    await press('Enviar');
    await until('white screen', 5, () => document.querySelector('.morse-screen')?.style.background.includes('255'));
    await run(() => window.__back());
    check(await run(() => !document.querySelector('.morse-screen')), 'screen stayed');
    await until('stopped', 2, () => [...document.querySelectorAll('button')].some((button) => button.textContent === 'Enviar'));
  },
  'flashlight SOS stops when turned off': async () => {
    await run((lamp) => localStorage.setItem('grkit.sosChannels', JSON.stringify({ lamp, screen: false, sound: false, vibration: true })), real);
    await open('torch');
    await press('SOS');
    await press('Ligar');
    await pause(1500);
    await press('Desligar');
    await until('off', 2, () => [...document.querySelectorAll('button')].some((button) => button.textContent === 'Ligar'));
  },
  'auto clicker follows the page': async () => {
    const enabled = await run(() => JSON.parse(GRNative.tapState()).enabled);
    if (!enabled) {
      return 'skipped: accessibility is off';
    }
    await open('taps');
    await press('Segurar');
    await until('plan', 3, () => JSON.parse(GRNative.tapPlan()).mode === 'hold');

    return '';
  },
};

// The copy lives on the phone: if the cable drops half way, the next run puts everything back first.
const BACKUP = 'e2e-backup';
const restore = () => run((name) => {
  const { storage, plan } = JSON.parse(localStorage.getItem(name));
  localStorage.clear();
  Object.entries(storage).forEach(([key, value]) => localStorage.setItem(key, value));
  GRNative.tapConfigure(plan);
}, BACKUP);
if (await run((name) => localStorage.getItem(name) !== null, BACKUP)) {
  console.log('putting back what an interrupted run left');
  await restore();
}
await run((name) => localStorage.setItem(name, JSON.stringify({ storage: { ...localStorage }, plan: GRNative.tapPlan() })), BACKUP);
await send('Runtime.enable');
await pause(300);
problems.length = 0;
let failed = 0;
try {
  for (const [name, test] of Object.entries(tests).filter(([title]) => title.includes(filter))) {
    const started = Date.now();
    try {
      const limit = new Promise((resolve, reject) => { setTimeout(() => reject(new Error(`took over ${LONGEST_SECONDS} s`)), LONGEST_SECONDS * 1000).unref(); });
      const note = await Promise.race([test(), limit]);
      if (problems.length) {
        throw new Error(problems.splice(0).join('\n'));
      }
      console.log(`ok   ${name} (${((Date.now() - started) / 1000).toFixed(1)} s)${note ? ` ${note}` : ''}`);
    } catch (error) {
      failed += 1;
      problems.length = 0;
      console.log(`FAIL ${name}: ${error.message}`);
      await run(() => { while (window.__back()) { /* closes sheets and tools */ } }).catch(() => {});
    }
  }
} finally {
  await open(null);
  await restore();
  await run(() => location.reload()).catch(() => {});
  socket.close();
  adb('forward', '--remove', `tcp:${PORT}`);
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
