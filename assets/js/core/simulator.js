// Desktop stand-in for the Android bridge, with the sensor list of a Galaxy S20 FE.
export function simulator() {
  const kinds = [
    [1, 'LSM6DSO Accelerometer', 'STMicro', 78.45, 0], [2, 'AK09918 Magnetometer', 'akm', 4912, 0], [4, 'LSM6DSO Gyroscope', 'STMicro', 34.9, 0],
    [5, 'STK31610 Light', 'sensortek', 60000, 1], [9, 'gravity', 'qualcomm', 156.99, 0], [10, 'linear_acceleration', 'qualcomm', 156.99, 0],
    [11, 'Rotation Vector', 'qualcomm', 1, 0], [18, 'step_detector', 'Samsung', 1, 3], [19, 'step_counter', 'Samsung', 1e9, 1], [8, 'Ear Hover Proximity', 'Samsung', 5, 1],
    [65587, 'STK31610 Light CCT', 'sensortek', 60000, 1],
  ];
  const running = new Map();
  const started = performance.now();
  const store = [];
  const track = [];
  let trip = null;
  const seconds = () => (performance.now() - started) / 1000;
  const wave = (amplitude, speed, phase = 0) => amplitude * Math.sin(seconds() * speed + phase);
  const read = (type, t) => {
    const s = (amplitude, speed, phase = 0) => amplitude * Math.sin(t * speed + phase);
    const pose = window.__pose;
    if (pose && (type === 1 || type === 9)) {
      return pose;
    }
    const table = {
      1: [0.35 + s(0.02, 40), -0.2 + s(0.02, 33), 9.79 + s(0.03, 60)], 2: [18 + s(1, 1), 4, -14], 4: [s(0.02, 9), s(0.02, 7), s(0.01, 5)],
      5: [320 + s(40, 0.6)], 9: [0.35, -0.2, 9.79], 10: [s(0.4, 6), s(0.3, 5), s(0.9, 12)], 11: [0.02, 0.018, Math.sin(-1.07 + s(0.02, 0.5)), Math.cos(-1.07 + s(0.02, 0.5)), 0.08],
      18: [1], 19: [4210 + Math.floor(t * 1.8)], 8: [5], 65587: [320, 4100, 210, 190, 140, 90],
    };

    return table[type] || [0];
  };
  const speed = () => Math.max(0, 19 + wave(6, 0.3));

  return {
    info: () => JSON.stringify({
      manufacturer: 'samsung', model: 'SM-G781B', hardware: 'qcom', board: 'kona', android: '13', sdk: 33, patch: '2025-10-01', build: 'simulador', abi: 'arm64-v8a', cores: 8,
      memoryTotal: 5.6e9, memoryFree: 2.1e9, storageTotal: 110e9, storageFree: 38e9, widthPixels: 1080, heightPixels: 2400, density: 3, xdpi: 409.432, ydpi: 406.4,
      refreshRate: 120, modes: ['1080x2400 @ 60 Hz', '1080x2400 @ 120 Hz'], hdr: true, wideColor: true, vibrationAmplitude: true, insetTop: 30, insetBottom: 16,
      features: { 'android.hardware.nfc': true, 'android.hardware.bluetooth_le': true, 'android.hardware.wifi': true, 'android.hardware.fingerprint': true, 'android.hardware.camera.flash': true, 'android.hardware.consumerir': false },
      sensors: kinds.map(([type, name, vendor, range, mode], index) => ({ index, type, name, vendor, version: 1, stringType: 'android.sensor.' + type, range, resolution: 0.0024, power: 0.17, minDelay: 2404, mode, wakeUp: false, preferred: true })),
    }),
    sensorStart: (index, period) => { running.set(index, { period: Math.max(period, 2500), last: seconds() }); return true; },
    sensorStop: (index) => running.delete(index),
    sensorReload: () => running.clear(),
    sensorDrain: () => {
      let text = '';
      const now = seconds();
      for (const [index, state] of running) {
        const step = kinds[index][4] ? 0.5 : state.period / 1e6;
        while (state.last + step <= now) {
          state.last += step;
          text += [index, 3, Math.round(state.last * 1e6), ...read(kinds[index][0], state.last)].join(',') + '|';
        }
      }

      return text;
    },
    magneticModel: () => '[-21.3,-35.2,22.9]',
    gpsWanted: () => {}, gpsLimit: () => {}, openLocationSettings: () => {},
    openAppSettings: () => {}, findPlaces: () => setTimeout(() => window.__event('places', JSON.stringify([{ name: 'Araçatuba, SP, Brasil', latitude: -21.2089, longitude: -50.4329 }, { name: 'Aeroporto de Araçatuba, SP', latitude: -21.1413, longitude: -50.4247 }])), 100),
    gpsState: () => JSON.stringify({
      permission: true, enabled: true, listening: true, satellitesVisible: 14, satellitesUsed: 9, satellitesStrong: 9,
      satellites: Array.from({ length: 14 }, (_, i) => [i + 2, [1, 3, 5, 6][i % 4], 18 + ((i * 7) % 25), 15 + ((i * 13) % 70), (i * 53) % 360, i < 9 ? 1 : 0]),
      fix: { latitude: -20.9 + seconds() / 9000, longitude: -50.4, altitude: 412.4, seaLevel: true, speed: speed(), speedAccuracy: 0.4, bearing: 64, accuracy: 4.2, time: Date.now(), ageMs: 300 },
      trip: trip && { ...trip, distance: 12400 + seconds() * 19, elapsedMs: 905000 + seconds() * 1000, movingMs: 840000 },
      ...window.__gps,
      sprint: { last60: 5.8, best60: 5.6, last100: null, best100: null },
    }),
    tripStart: () => { trip = { id: '1766300000000', running: true, distance: 0, elapsedMs: 0, movingMs: 0, maxSpeed: 27.4, averageSpeed: 15.2, ascent: 84, descent: 61, fixes: 900, rejected: 2 }; return true; },
    tripPause: (paused) => { trip.running = !paused; },
    tripStop: () => { store.unshift({ ...trip, distance: 12400, elapsedMs: 905000, movingMs: 840000, running: false }); trip = null; return store[0].id; },
    tripList: () => JSON.stringify(store),
    tripPoints: () => {
      if (track.length === 0) {
        for (let i = 0; i < 300; i += 1) {
          track.push([1766300000000 + i * 3000, -20.9 + 0.01 * Math.sin(i / 40), -50.4 + i * 0.0001, 400 + 20 * Math.sin(i / 60), 15 + 8 * Math.sin(i / 17), 60, 4].join(','));
        }
      }

      return track.join('\n');
    },
    tripDelete: () => { store.shift(); return true; }, tripExport: () => true,
    hasPermission: () => true, requestPermission: () => {},
    vibrate: () => {}, torch: () => true, playTone: () => {}, stopTone: () => {},
    micStart: () => 'voice', micStop: () => {},
    micRead: () => Math.floor(seconds() * 21) + ',' + Array.from({ length: 2048 }, (_, i) => Math.round(900 * Math.sin((2 * Math.PI * 441.5 * i) / 44100) + 300 * Math.sin((2 * Math.PI * 883 * i) / 44100))).join(','),
    battery: () => JSON.stringify({ level: 76, temperature: 31.4, voltage: 4.05, plugged: 0, status: 3, health: 2, technology: 'Li-ion', current: -412000, charge: 3100000 }),
    biometric: () => setTimeout(() => window.__event('biometric', 'ok'), 300),
    timerSet: () => true, timerCancel: () => {},
    scan: () => setTimeout(() => window.__event('codes', JSON.stringify(window.__codes || [])), 60),
    copy: () => {}, shareText: () => {}, openLink: () => true, openWifiSettings: () => {},
    nightState: () => JSON.stringify({ allowed: Boolean(window.__tapsEnabled), enabled: Boolean(window.__night), strength: 0.4, blueCut: 0.87 }), nightConfigure: () => {}, nightEnable: (on) => { window.__night = on; }, nightPreview: () => {},
    tapState: () => JSON.stringify({ enabled: Boolean(window.__tapsEnabled), shown: false, running: false, steps: 0, edits: 0 }), tapPlan: () => '{}', tapConfigure: () => {}, tapShow: () => {}, openAccessibilitySettings: () => {},
    window: () => {}, brightness: () => {}, captureKeys: () => {}, export: () => true, exportImage: () => true,
  };
}
