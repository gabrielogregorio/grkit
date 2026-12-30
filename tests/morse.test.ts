import assert from 'node:assert/strict';
import test from 'node:test';
import { MorseReader, MorseReceiver, ToneReceiver, VibrationReceiver, encode, toSteps } from '../web/core/morse.ts';
import { isOn, marksOf, random } from './support.ts';

const SOUND_RATE = 44100;
const BLOCK = 2048;

/** Keeps the messages and plays text to a reader with uneven human timing. */
function listener() {
  const messages: string[] = [];
  const reader = new MorseReader((message) => messages.push(message.text));
  const play = (text: string, unit: number, wobble = 0, start = 0) => {
    const chance = random(7);
    let time = start + 1000;
    for (const { on, units } of toSteps(encode(text).words)) {
      reader.edge(on, time);
      time += units * unit * (1 + (chance() - 0.5) * 2 * wobble);
    }
    reader.read(time);
    reader.read(time + unit * 20 + 2000);

    return time;
  };

  return { messages, reader, play };
}

function readBack(text: string, unit: number, wobble = 0) {
  const { messages, play } = listener();
  play(text, unit, wobble);

  return messages;
}

test('encodes with accents folded and tells what it skips', () => {
  const { words, skipped } = encode('Olá, ção €');
  assert.equal(words.map((word) => word.map(({ letter }) => letter).join('')).join(' '), 'OLA, CAO');
  assert.deepEqual(skipped, ['€']);
  assert.deepEqual(
    toSteps(encode('A E').words).map(({ on, units }) => (on ? units : -units)),
    [1, -1, 3, -7, 1, -7],
  );
});

test('reads any speed without being told, even with an unsteady hand', () => {
  for (const unit of [50, 80, 120, 200, 350, 600, 900]) {
    assert.deepEqual(readBack('SOCORRO ESTOU NA ILHA 42', unit), ['SOCORRO ESTOU NA ILHA 42'], `unit ${unit}`);
    assert.deepEqual(readBack('PRECISO DE AJUDA', unit, 0.25), ['PRECISO DE AJUDA'], `unsteady ${unit}`);
  }
});

test('follows senders of different speeds one after the other', () => {
  const { messages, play } = listener();
  const end = play('ALO BASE', 100, 0.1);
  play('AQUI E O BARCO', 420, 0.1, end + 9000);
  assert.deepEqual(messages, ['ALO BASE', 'AQUI E O BARCO']);
});

test('shows the text while it arrives', () => {
  const { reader } = listener();
  let time = 0;
  const seen: string[] = [];
  for (const { on, units } of toSteps(encode('SOL MAR').words)) {
    reader.edge(on, time);
    time += units * 200;
    seen.push(reader.read(time - 1).text);
  }
  assert.ok(seen.includes('SOL') && seen.includes('SOL M'), seen.join('|'));
});

/** Camera of `fps` frames looking at a small lamp in a noisy scene with a slow change of exposure. */
function film(text: string, unit: number, fps: number, { lamp = 230, base = 40, shake = false } = {}) {
  const [columns, rows] = [24, 32];
  const messages: string[] = [];
  const receiver = new MorseReceiver(columns, rows, (message) => messages.push(message.text));
  const chance = random(3);
  const { marks, end } = marksOf(text, 1500, unit);
  for (let now = 0; now < end + unit * 20 + 3000; now += (1000 / fps) * (0.8 + chance() * 0.4)) {
    const cells = new Uint8Array(columns * rows).map((_, index) => base + (index % 7) + chance() * 6);
    const spot = 10 * columns + 8 + (shake && chance() < 0.5 ? 1 : 0);
    if (isOn(marks, now)) {
      cells[spot] = lamp - (lamp - base) * 0.2 * Math.min(1, (now % 900) / 800);
    }
    receiver.frame(cells, now);
    receiver.reader.read(now);
  }

  return messages;
}

test('camera finds the lamp and loses no letter, near or far, fast or slow', () => {
  assert.deepEqual(film('SOS BARCO', 200, 24), ['SOS BARCO']);
  assert.deepEqual(film('OI TUDO BEM', 120, 30), ['OI TUDO BEM']);
  assert.deepEqual(film('LONGE', 300, 15, { lamp: 95 }), ['LONGE']);
  assert.deepEqual(film('MAO TREME', 250, 24, { shake: true }), ['MAO TREME']);
});

test('a still scene says nothing', () => {
  assert.deepEqual(film('SOS', 200, 24, { lamp: 50 }), []);
});

test('a phone motor is read from the gyroscope, over hand movement and at the edge of the sampling rate', () => {
  // The S20 FE motor turns at 204 Hz and its gyroscope gives 409 readings per second: almost exactly half.
  const rate = 409;
  const cases = [
    { motor: 204, unit: 0.2, strength: 0.02 },
    { motor: 175, unit: 0.15, strength: 0.004 },
    { motor: 230, unit: 0.3, strength: 0.02 },
  ];
  for (const { motor, unit, strength } of cases) {
    const messages: string[] = [];
    const receiver = new VibrationReceiver((message) => messages.push(message.text));
    const chance = random(11);
    const noise = () => (chance() - 0.5) * 0.0008;
    const { marks, end } = marksOf('SOS BOTE', 1, unit);
    let level = 0;
    for (let i = 0; i / rate < end + 6; i += 1) {
      const time = i / rate;
      level += ((isOn(marks, time) ? strength : 0) - level) * 0.12;
      const wave = level * Math.sin(2 * Math.PI * motor * time);
      const hand = 0.05 * Math.sin(2 * Math.PI * 1.3 * time);
      receiver.reading([wave + hand + noise(), wave * 0.7 - hand + noise(), noise()], time);
      receiver.reader.read(time * 1000);
    }
    assert.deepEqual(messages, ['SOS BOTE'], `motor ${motor}`);
  }
});

/** Records `seconds` of the sound `wave` gives at each instant, over noise, and returns what was read. */
function record(seconds: number, wave: (time: number) => number, noise: number, { seed = 5, only = 0 } = {}) {
  const messages: string[] = [];
  const receiver = new ToneReceiver(SOUND_RATE, (message) => messages.push(message.text), only);
  const chance = random(seed);
  for (let number = 0; (number * BLOCK) / SOUND_RATE < seconds; number += 1) {
    const samples = Float64Array.from(
      { length: BLOCK },
      (_, i) => wave((number * BLOCK + i) / SOUND_RATE) + (chance() - 0.5) * noise,
    );
    receiver.block(samples, number);
    receiver.reader.read(((number + 1) * BLOCK * 1000) / SOUND_RATE);
  }

  return messages;
}

const tone = (hertz: number, time: number) => Math.sin(2 * Math.PI * hertz * time);

test('beeps of any pitch and speed are read over room noise', () => {
  const cases = [
    { pitch: 650, unit: 0.2, volume: 0.05, noise: 0.01 },
    { pitch: 1000, unit: 0.08, volume: 0.2, noise: 0.05 },
    { pitch: 2333, unit: 0.12, volume: 0.02, noise: 0.004 },
  ];
  for (const { pitch, unit, volume, noise } of cases) {
    const { marks, end } = marksOf('ALO SOS 5', 1.2, unit);
    const messages = record(end + 5, (time) => (isOn(marks, time) ? volume * tone(pitch, time) : 0), noise);
    assert.deepEqual(messages, ['ALO SOS 5'], `pitch ${pitch}`);
  }
});

test('room noise alone is not a message', () => {
  assert.deepEqual(
    record(14, () => 0, 0.05, { seed: 9 }),
    [],
  );
});

test('a voice in the room does not hide the beeps', () => {
  const { marks, end } = marksOf('OI 5', 4, 0.12);
  let phase = 0;
  // Sliding pitch with harmonics, in syllables, only before the message.
  const voice = (time: number) => {
    phase += (2 * Math.PI * (210 + 60 * Math.sin(time * 5))) / SOUND_RATE;
    if (time >= 3.2 || Math.sin(time * 9) <= 0) {
      return 0;
    }

    return [1, 2, 3, 4, 5].reduce((sum, part) => sum + Math.sin(phase * part) / part, 0) * 0.08;
  };
  const messages = record(end + 5, (time) => voice(time) + (isOn(marks, time) ? 0.05 * tone(650, time) : 0), 0.01);
  assert.equal(messages.at(-1), 'OI 5', messages.join('|'));
});

test('with one pitch chosen, louder music in the room is ignored', () => {
  const { marks, end } = marksOf('OI 5', 2, 0.15);
  // Notes measured in the room where this failed.
  const notes = [969, 1206, 1098, 861];
  let phase = 0;
  const music = (time: number) => {
    phase += (2 * Math.PI * (notes[Math.floor(time / 0.4) % notes.length] ?? 0)) / SOUND_RATE;

    return 0.15 * Math.sin(phase);
  };
  const messages = record(end + 5, (time) => music(time) + (isOn(marks, time) ? 0.08 * tone(650, time) : 0), 0.01, {
    only: 650,
  });
  // The first note of the music may pass for a dot.
  assert.match(messages.at(-1) ?? '', /^(E )?OI 5$/);
});

test('faint puffs before the first beep do not spoil the first letter', () => {
  // Two weak puffs, as recorded on the S20 FE with a whistle being played near it, then the message.
  const puffs = [
    { from: 1.2, to: 1.27 },
    { from: 1.33, to: 1.4 },
  ];
  const { marks, end } = marksOf('OI 5', 1.6, 0.1);
  const volume = (time: number) => {
    if (isOn(puffs, time)) {
      return 0.004;
    }

    return isOn(marks, time) ? 0.12 : 0;
  };
  const messages = record(end + 4, (time) => volume(time) * tone(650, time), 0.002, { seed: 9, only: 650 });
  assert.deepEqual(messages, ['OI 5']);
});
