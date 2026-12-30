import assert from 'node:assert/strict';
import test from 'node:test';
import { MorseReader, MorseReceiver, encode, toSteps } from '../assets/js/core/morse.js';

function random(seed) {
  let state = seed;

  return () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
}

/** Plays text to a reader with uneven human timing and returns the messages. */
function play(text, unit, wobble = 0, reader = null, start = 0) {
  const messages = [];
  const target = reader || new MorseReader();
  target.onmessage = (message) => messages.push(message.text);
  const chance = random(7);
  let time = start + 1000;
  for (const { on, units } of toSteps(encode(text).words)) {
    target.edge(on, time);
    time += units * unit * (1 + (chance() - 0.5) * 2 * wobble);
  }
  target.read(time);
  target.read(time + unit * 20 + 2000);

  return { messages, end: time };
}

test('encodes with accents folded and tells what it skips', () => {
  const { words, skipped } = encode('Olá, ção €');
  assert.equal(words.map((word) => word.map(({ letter }) => letter).join('')).join(' '), 'OLA, CAO');
  assert.deepEqual(skipped, ['€']);
  assert.deepEqual(toSteps(encode('A E').words).map(({ on, units }) => (on ? units : -units)), [1, -1, 3, -7, 1, -7]);
});

test('reads any speed without being told, even with an unsteady hand', () => {
  for (const unit of [50, 80, 120, 200, 350, 600, 900]) {
    assert.deepEqual(play('SOCORRO ESTOU NA ILHA 42', unit).messages, ['SOCORRO ESTOU NA ILHA 42'], `unit ${unit}`);
    assert.deepEqual(play('PRECISO DE AJUDA', unit, 0.25).messages, ['PRECISO DE AJUDA'], `unsteady ${unit}`);
  }
});

test('follows senders of different speeds one after the other', () => {
  const reader = new MorseReader();
  const first = play('ALO BASE', 100, 0.1, reader);
  assert.deepEqual(first.messages, ['ALO BASE']);
  assert.deepEqual(play('AQUI E O BARCO', 420, 0.1, reader, first.end + 9000).messages, ['AQUI E O BARCO']);
});

test('shows the text while it arrives', () => {
  const reader = new MorseReader();
  let time = 0;
  const seen = [];
  for (const { on, units } of toSteps(encode('SOL MAR').words)) {
    reader.edge(on, time);
    time += units * 200;
    seen.push(reader.read(time - 1).text);
  }
  assert.ok(seen.includes('SOL') && seen.includes('SOL M'), seen.join('|'));
});

/** Camera of `fps` frames looking at a small lamp in a noisy scene with a slow change of exposure. */
function film(text, unit, fps, options = {}) {
  const { lamp = 230, base = 40, shake = 0 } = options;
  const [columns, rows] = [24, 32];
  const messages = [];
  const receiver = new MorseReceiver(columns, rows, (message) => messages.push(message.text));
  const chance = random(3);
  const changes = [];
  let time = 1500;
  for (const { on, units } of toSteps(encode(text).words)) {
    changes.push([time, time + units * unit, on]);
    time += units * unit;
  }
  for (let now = 0; now < time + unit * 20 + 3000; now += (1000 / fps) * (0.8 + chance() * 0.4)) {
    const lit = changes.some(([from, to, on]) => on && now >= from && now < to);
    const cells = new Uint8Array(columns * rows).map((_, index) => base + (index % 7) + chance() * 6);
    const spot = 10 * columns + 8 + (shake && chance() < 0.5 ? 1 : 0);
    if (lit) {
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
  assert.deepEqual(film('MAO TREME', 250, 24, { shake: 1 }), ['MAO TREME']);
});

test('a still scene says nothing', () => {
  assert.deepEqual(film('SOS', 200, 24, { lamp: 50 }), []);
});

test('a phone motor is read from the gyroscope, over hand movement and at the edge of the sampling rate', async () => {
  const { VibrationReceiver } = await import('../assets/js/core/morse.js');
  // The S20 FE motor turns at 204 Hz and its gyroscope gives 409 readings per second: almost exactly half.
  for (const [motor, unit, strength] of [[204, 200, 0.02], [175, 150, 0.004], [230, 300, 0.02]]) {
    const messages = [];
    const receiver = new VibrationReceiver((message) => messages.push(message.text));
    const chance = random(11);
    const changes = [];
    let end = 1;
    for (const { on, units } of toSteps(encode('SOS BOTE').words)) {
      changes.push([end, end + (units * unit) / 1000, on]);
      end += (units * unit) / 1000;
    }
    let level = 0;
    for (let i = 0; i / 409 < end + 6; i += 1) {
      const time = i / 409;
      const wanted = changes.some(([from, to, on]) => on && time >= from && time < to) ? strength : 0;
      level += (wanted - level) * 0.12;
      const wave = level * Math.sin(2 * Math.PI * motor * time);
      const hand = 0.05 * Math.sin(2 * Math.PI * 1.3 * time);
      receiver.reading([wave + hand + (chance() - 0.5) * 0.0008, wave * 0.7 - hand + (chance() - 0.5) * 0.0008, (chance() - 0.5) * 0.0008], time);
      receiver.reader.read(time * 1000);
    }
    assert.deepEqual(messages, ['SOS BOTE'], `motor ${motor}`);
  }
});

test('beeps of any pitch and speed are read over room noise', async () => {
  const { ToneReceiver } = await import('../assets/js/core/morse.js');
  for (const [pitch, unit, volume, noise] of [[650, 200, 0.05, 0.01], [1000, 80, 0.2, 0.05], [2333, 120, 0.02, 0.004]]) {
    const messages = [];
    const receiver = new ToneReceiver(44100, (message) => messages.push(message.text));
    const chance = random(5);
    const changes = [];
    let end = 1.2;
    for (const { on, units } of toSteps(encode('ALO SOS 5').words)) {
      changes.push([end, end + (units * unit) / 1000, on]);
      end += (units * unit) / 1000;
    }
    for (let number = 0; (number * 2048) / 44100 < end + 5; number += 1) {
      const samples = Float64Array.from({ length: 2048 }, (_, i) => {
        const time = (number * 2048 + i) / 44100;
        const lit = changes.some(([from, to, on]) => on && time >= from && time < to);

        return (lit ? volume * Math.sin(2 * Math.PI * pitch * time) : 0) + (chance() - 0.5) * noise;
      });
      receiver.block(samples, number);
      receiver.reader.read(((number + 1) * 2048 * 1000) / 44100);
    }
    assert.deepEqual(messages, ['ALO SOS 5'], `pitch ${pitch}`);
  }
});

test('room noise alone is not a message', async () => {
  const { ToneReceiver } = await import('../assets/js/core/morse.js');
  const messages = [];
  const receiver = new ToneReceiver(44100, (message) => messages.push(message.text));
  const chance = random(9);
  for (let number = 0; number < 300; number += 1) {
    receiver.block(Float64Array.from({ length: 2048 }, () => (chance() - 0.5) * 0.05), number);
    receiver.reader.read((number * 2048 * 1000) / 44100);
  }
  assert.deepEqual(messages, []);
});

test('a voice in the room does not hide the beeps', async () => {
  const { ToneReceiver } = await import('../assets/js/core/morse.js');
  const messages = [];
  const receiver = new ToneReceiver(44100, (message) => messages.push(message.text));
  const chance = random(5);
  const changes = [];
  let end = 4;
  for (const { on, units } of toSteps(encode('OI 5').words)) {
    changes.push([end, end + units * 0.12, on]);
    end += units * 0.12;
  }
  let phase = 0;
  for (let number = 0; (number * 2048) / 44100 < end + 5; number += 1) {
    const samples = Float64Array.from({ length: 2048 }, (_, i) => {
      const time = (number * 2048 + i) / 44100;
      // Sliding pitch with harmonics, in syllables, only before the message.
      phase += (2 * Math.PI * (210 + 60 * Math.sin(time * 5))) / 44100;
      const voice = time < 3.2 && Math.sin(time * 9) > 0 ? [1, 2, 3, 4, 5].reduce((sum, part) => sum + Math.sin(phase * part) / part, 0) * 0.08 : 0;
      const lit = changes.some(([from, to, on]) => on && time >= from && time < to);

      return voice + (lit ? 0.05 * Math.sin(2 * Math.PI * 650 * time) : 0) + (chance() - 0.5) * 0.01;
    });
    receiver.block(samples, number);
    receiver.reader.read(((number + 1) * 2048 * 1000) / 44100);
  }
  assert.equal(messages.at(-1), 'OI 5', messages.join('|'));
});

test('with one pitch chosen, louder music in the room is ignored', async () => {
  const { ToneReceiver } = await import('../assets/js/core/morse.js');
  const messages = [];
  const receiver = new ToneReceiver(44100, (message) => messages.push(message.text), 650);
  const chance = random(5);
  const changes = [];
  let end = 2;
  for (const { on, units } of toSteps(encode('OI 5').words)) {
    changes.push([end, end + units * 0.15, on]);
    end += units * 0.15;
  }
  // Notes measured in the room where this failed.
  let phase = 0;
  const notes = [969, 1206, 1098, 861];
  for (let number = 0; (number * 2048) / 44100 < end + 5; number += 1) {
    const samples = Float64Array.from({ length: 2048 }, (_, i) => {
      const time = (number * 2048 + i) / 44100;
      const lit = changes.some(([from, to, on]) => on && time >= from && time < to);

      phase += (2 * Math.PI * notes[Math.floor(time / 0.4) % 4]) / 44100;

      return 0.15 * Math.sin(phase) + (lit ? 0.08 * Math.sin(2 * Math.PI * 650 * time) : 0) + (chance() - 0.5) * 0.01;
    });
    receiver.block(samples, number);
    receiver.reader.read(((number + 1) * 2048 * 1000) / 44100);
  }
  // The first note of the music may pass for a dot.
  assert.match(messages.at(-1), /^(E )?OI 5$/);
});

test('faint puffs before the first beep do not spoil the first letter', async () => {
  const { ToneReceiver } = await import('../assets/js/core/morse.js');
  const messages = [];
  const receiver = new ToneReceiver(44100, (message) => messages.push(message.text), 650);
  const chance = random(9);
  // Two weak puffs, as recorded on the S20 FE with a whistle being played near it, then the message.
  const changes = [[1.2, 1.27, 0.004], [1.33, 1.4, 0.004]];
  let end = 1.6;
  for (const { on, units } of toSteps(encode('OI 5').words)) {
    changes.push([end, end + units * 0.1, on ? 0.12 : 0]);
    end += units * 0.1;
  }
  for (let number = 0; (number * 2048) / 44100 < end + 4; number += 1) {
    receiver.block(Float64Array.from({ length: 2048 }, (_, i) => {
      const time = (number * 2048 + i) / 44100;
      const loud = changes.find(([from, to]) => time >= from && time < to)?.[2] ?? 0;

      return loud * Math.sin(2 * Math.PI * 650 * time) + (chance() - 0.5) * 0.002;
    }), number);
    receiver.reader.read(((number + 1) * 2048 * 1000) / 44100);
  }
  assert.deepEqual(messages, ['OI 5']);
});
