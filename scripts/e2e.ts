// End-to-end test on the connected phone, through the WebView debugger. Usage: ./build.sh e2e [part of a test name]
// Settings and history are saved before and put back at the end. Needs the phone unlocked with GRKit on screen.
import { setTimeout as pause } from 'node:timers/promises';
import { z } from 'zod';
import { StoredTapPlan, TapState, readAnswer } from '../web/core/answers.ts';
import { errorMessage } from '../web/core/errors.ts';
import { readSetting, type SettingKey, type Settings } from '../web/core/settings.ts';
import { WebViewPage, adb } from './web-view.ts';

const PORT = Number(process.env.E2E_PORT ?? 9334);
const LONGEST_SECONDS = 75;
const PHONE_ONLY = 'skipped: needs a real phone';
const STORED = 'grkit.';
const filter = process.argv[2] ?? '';
if (!adb('shell', 'dumpsys window | grep mCurrentFocus').includes('com.grkit.app')) {
  console.error('GRKit is not on screen. Open it on the phone: this test never takes the screen from another app.');
  process.exit(2);
}
const real = adb('shell', 'getprop', 'ro.kernel.qemu') !== '1';
adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${adb('shell', 'pidof', 'com.grkit.app')}`);
const page = await WebViewPage.connect(PORT);

function check(condition: boolean, label: string): asserts condition {
  if (!condition) {
    throw new Error(label);
  }
}

const open = async (id: string | null) => {
  await page.run((tool) => window.__open(tool), id);
  await pause(400);
};
const goBack = () => page.run(() => window.__back());
const press = (label: string) =>
  page.run((text) => {
    const found = [...document.querySelectorAll('button')]
      .filter((button) => button.textContent.startsWith(text) && button.offsetParent !== null)
      .pop();
    if (!found) {
      throw new Error(`no button "${text}"`);
    }
    found.click();
  }, label);
const hasButton = (label: string) =>
  page.run((text) => [...document.querySelectorAll('button')].some((button) => button.textContent === text), label);
const openByName = (name: string) =>
  page.run(
    (text) =>
      [...document.querySelectorAll<HTMLElement>('.tools button')]
        .find((button) => button.textContent === text)
        ?.click(),
    name,
  );

const store = <K extends SettingKey>(key: K, value: Partial<Settings[K]> | Settings[K]) =>
  page.run((name, text) => localStorage.setItem(name, text), STORED + key, JSON.stringify(value));
const stored = async <K extends SettingKey>(key: K) =>
  readSetting(key, await page.run((name) => localStorage.getItem(name), STORED + key));

/** Asks again until the check gives something, and returns it. */
async function eventually<T>(what: string, seconds: number, look: () => Promise<T>) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end;) {
    const value = await look();
    if (value) {
      return value;
    }
    await pause(200);
  }
  throw new Error(`waited ${seconds} s for: ${what}`);
}

const SILENT = { lamp: false, screen: false, sound: false, vibration: false };

async function sendMorse(text: string, unit: number, channel: 'lamp' | 'vibration' | 'sound', source: string) {
  await store('morse', { ...SILENT, text, unit, repeat: false, onlyTone: true, [channel]: true });
  await store('morseLog', []);
  await open('morse');
  await press(source);
  await pause(2500);
  await press('Enviar');
  // Music in the room may leave messages of its own, before or around the one that was sent.
  const isWanted = (message: string) => (channel === 'sound' ? message.includes(text) : true);
  const heard = await eventually(`"${text}" by ${channel}`, (text.length * 12 * unit) / 1000 + 12, async () => {
    const log = await stored('morseLog');

    return log.map((entry) => entry.text).find(isWanted);
  });
  await open(null);
  check(channel === 'sound' || heard === text, `sent "${text}", read "${heard}"`);
}

/** A test may answer with a note, such as why it was skipped. */
type Test = () => Promise<string | undefined>;

async function onPhone(test: () => Promise<void>) {
  if (!real) {
    return PHONE_ONLY;
  }
  await test();

  return undefined;
}
/** How many cameras Android has: some emulators come with only one. */
function installedCameras() {
  const count = /Number of camera devices: (\d+)/.exec(adb('shell', 'dumpsys', 'media.camera'))?.[1];
  if (!count) {
    throw new Error('Android did not say how many cameras it has');
  }

  return Number(count);
}

/** Text of the button that changes the camera, or null while it is hidden. */
const cameraButton = () =>
  page.run(
    () =>
      [...document.querySelectorAll('button')].find(
        (button) => button.textContent.startsWith('Câmera:') && button.offsetParent !== null,
      )?.textContent ?? null,
  );
const tapPlan = () => page.run(() => window.GRNative?.tapPlan() ?? '{}');

const tests: Readonly<Record<string, Test>> = {
  'every tool opens without error': async () => {
    await open(null);
    const names = await page.run(() =>
      [...document.querySelectorAll('.tools button')].map((button) => button.textContent),
    );
    check(names.length >= 25, `only ${names.length} tools`);
    for (const name of names) {
      await openByName(name);
      await pause(350);
      const broken = await page.run(
        () =>
          document.body.textContent.includes('Esta ferramenta não abriu') ||
          !document.querySelector('.body')?.children.length,
      );
      check(!broken, `${name} did not open`);
      check(await goBack(), `${name} has no way back`);
    }
  },
  'grid keeps its scroll': async () => {
    await open(null);
    const scroll = () => page.run(() => document.querySelector('.body')?.scrollTop ?? 0);
    await page.run(() => document.querySelector('.body')?.scrollTo(0, 300));
    await pause(200);
    const before = await scroll();
    await openByName('Conversor');
    await goBack();
    const after = await scroll();
    check(before > 0 && Math.abs(before - after) <= 1, `scroll was ${before}, came back at ${after}`);
  },
  'metal finds a reference and restores its defaults': async () => {
    await open('metal');
    await eventually('reference', 10, () =>
      page.run(() => /Nada|Metal/.test(document.querySelector('p[role=status]')?.textContent ?? '')),
    );
    const { threshold } = readSetting('metal', null);
    await press('+ 1');
    check((await stored('metal')).threshold !== threshold, 'limit did not change');
    await press('Voltar ao padrão');
    check((await stored('metal')).threshold === threshold, 'default did not come back');
  },
  'seismograph records a simulated quake': async () => {
    await store('quakes', []);
    await open('seismo');
    await eventually('sensor ready', 12, () =>
      page.run(() => !document.querySelector('.seismo-status')?.textContent.startsWith('Preparando')),
    );
    await press('Simular');
    await press('Forte');
    const quake = await eventually('record', 45, async () => (await stored('quakes')).find((event) => event.simulated));
    check(quake.peak > 1 && quake.peak < 5, `peak ${quake.peak}`);
  },
  'code reader opens each camera': async () => {
    const installed = installedCameras();
    const wanted = Math.min(installed, real ? 3 : 2);
    const names = new Set<string>();
    await open('scanner');
    for (let i = 0; i < Math.max(wanted, 1); i += 1) {
      await eventually('picture', 15, () =>
        page.run(() => document.querySelector<HTMLElement>('.scanner')?.dataset.camera === 'live'),
      );
      const name = await cameraButton();
      if (name === null) {
        break;
      }
      names.add(name);
      await press('Câmera:');
      await pause(300);
    }
    if (wanted < 2) {
      check(names.size === 0, 'offers to change the only camera');

      return 'this device has one camera';
    }
    const seen = await page.run(async () =>
      (await navigator.mediaDevices.enumerateDevices())
        .filter((device) => device.kind === 'videoinput')
        .map((device) => device.label),
    );
    check(
      names.size >= wanted,
      `Android has ${installed} cameras, the page sees ${JSON.stringify(seen)}, the reader offered: ${[...names].join(', ')}`,
    );

    return undefined;
  },
  'sound meter hears the room': () =>
    onPhone(async () => {
      await store('soundMode', 'level');
      await open('sound');
      await eventually('level', 5, () =>
        page.run(() => Number.parseInt(document.querySelector('.big')?.textContent ?? '', 10) > 0),
      );
    }),
  'morse by flash and camera': () => onPhone(() => sendMorse('OI', 150, 'lamp', 'Câmera')),
  'morse by vibration': () => onPhone(() => sendMorse('SOS', 200, 'vibration', 'Vibração')),
  'morse by sound': () => onPhone(() => sendMorse('OI 5', 100, 'sound', 'Som')),
  'morse by screen lights it and lets go': async () => {
    await store('morse', { ...SILENT, text: 'E', unit: 200, screen: true, repeat: true });
    await open('morse');
    await press('Enviar');
    await eventually('white screen', 5, () =>
      page.run(() => document.querySelector<HTMLElement>('.morse-screen')?.style.background.includes('255')),
    );
    await goBack();
    check(await page.run(() => !document.querySelector('.morse-screen')), 'screen stayed');
    await eventually('stopped', 2, () => hasButton('Enviar'));
  },
  'flashlight SOS stops when turned off': async () => {
    await store('sosChannels', { ...SILENT, lamp: real, vibration: true });
    await open('torch');
    await press('SOS');
    await press('Ligar');
    await pause(1500);
    await press('Desligar');
    await eventually('off', 2, () => hasButton('Ligar'));
  },
  'auto clicker follows the page': async () => {
    const { enabled } = readAnswer(TapState, await page.run(() => window.GRNative?.tapState() ?? ''));
    if (!enabled) {
      return 'skipped: accessibility is off';
    }
    await open('taps');
    await press('Segurar');
    await eventually('plan', 3, async () => readAnswer(StoredTapPlan, await tapPlan())?.mode === 'hold');

    return undefined;
  },
};

// The copy lives on the phone: if the cable drops half way, the next run puts everything back first.
const BACKUP = 'e2e-backup';
const Backup = z.object({ storage: z.record(z.string(), z.string()), plan: z.string() });

async function restore() {
  const { storage, plan } = Backup.parse(
    JSON.parse(await page.run((name) => localStorage.getItem(name) ?? '', BACKUP)),
  );
  await page.run(
    (values, taps) => {
      localStorage.clear();
      Object.entries(values).forEach(([key, value]) => localStorage.setItem(key, value));
      window.GRNative?.tapConfigure(taps);
    },
    storage,
    plan,
  );
}

async function runTest(name: string, test: Test) {
  const started = Date.now();
  const timeout = new AbortController();
  try {
    const limit = pause(LONGEST_SECONDS * 1000, undefined, { signal: timeout.signal }).then(() => {
      throw new Error(`took over ${LONGEST_SECONDS} s`);
    });
    const note = await Promise.race([test(), limit]);
    if (page.problems.length > 0) {
      throw new Error(page.problems.join('\n'));
    }
    console.log(`ok   ${name} (${((Date.now() - started) / 1000).toFixed(1)} s) ${note ?? ''}`.trimEnd());

    return true;
  } catch (error) {
    console.log(`FAIL ${name}: ${errorMessage(error)}`);
    // Closes sheets and tools. A page that no longer answers fails the next test anyway.
    await page
      .run(() => {
        while (window.__back());
      })
      .catch(() => undefined);

    return false;
  } finally {
    timeout.abort();
    page.problems.length = 0;
  }
}

if (await page.run((name) => localStorage.getItem(name) !== null, BACKUP)) {
  console.log('putting back what an interrupted run left');
  await restore();
}
await page.run(
  (name) =>
    localStorage.setItem(
      name,
      JSON.stringify({ storage: Object.fromEntries(Object.entries(localStorage)), plan: window.GRNative?.tapPlan() }),
    ),
  BACKUP,
);
await page.send('Runtime.enable');
await pause(300);
page.problems.length = 0;
let failed = 0;
try {
  for (const [name, test] of Object.entries(tests).filter(([title]) => title.includes(filter))) {
    failed += (await runTest(name, test)) ? 0 : 1;
  }
} finally {
  await open(null);
  await restore();
  await page.run(() => location.reload()).catch(() => undefined);
  page.close();
  adb('forward', '--remove', `tcp:${PORT}`);
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
