import { ensurePermission, native } from '../core/native.js';
import { button, confirm, format, h, preferences, readouts, segmented, setWindow, sheet, toast } from '../core/ui.js';
import { Surface, circle, colors, line, plot, text } from '../core/draw.js';
import { gpsStatus } from '../core/gps-status.js';
import { UNITS, currentSpeed } from '../core/gps.js';
import { cardinal, clamp, clockText } from '../core/math.js';

const SCALES = [40, 80, 120, 180, 240, 360];
const CONSTELLATIONS = { 1: 'GPS', 2: 'SBAS', 3: 'GLONASS', 4: 'QZSS', 5: 'BeiDou', 6: 'Galileo', 7: 'NavIC' };

export default {
  id: 'speed', title: 'Velocímetro', icon: 'speed',
  mount(root, life) {
    const normalWindow = () => setWindow({ orientation: 'any', keepOn: true });
    normalWindow();
    let tab = 'panel';
    let unit = preferences.get('speedUnit', 'kmh');
    let limit = preferences.get('speedLimit', 0);
    let state = {};
    let needle = 0;
    let speeds = [];
    const [unitName, factor, longMeters, longName] = [() => UNITS[unit][0], () => UNITS[unit][1], () => UNITS[unit][2], () => UNITS[unit][3]];
    const speedText = (metersPerSecond, digits = 0) => (Number.isFinite(metersPerSecond) ? `${format(metersPerSecond * factor(), digits)} ${unitName()}` : '-');
    const distanceText = (meters) => `${format(meters / longMeters(), meters < 100000 ? 2 : 1)} ${longName()}`;
    const applyLimit = () => native.gpsLimit(limit / factor());

    const status = gpsStatus({ hideWhenFixed: true });
    const holder = h('div', { class: 'body', style: 'padding:0' });
    const dial = new Surface('dial');
    const live = readouts([['max', 'Máxima'], ['average', 'Média andando'], ['distance', 'Distância'], ['moving', 'Tempo andando'], ['elapsed', 'Tempo total'], ['altitude', 'Altitude'], ['bearing', 'Direção'], ['accuracy', 'Precisão'], ['satellites', 'Satélites']]);
    const startButton = button('Iniciar viagem', async () => {
      if (!(await ensurePermission('ACCESS_FINE_LOCATION'))) {
        toast('Sem localização não dá para medir velocidade.');
        return;
      }
      await ensurePermission('POST_NOTIFICATIONS');
      if (native.tripStart()) {
        speeds = [];
        toast('Gravando. Continua mesmo com a tela apagada.');
      }
      refresh();
    }, 'primary');
    const pauseButton = button('Pausar', () => { native.tripPause(state.trip.running); refresh(); });
    const stopButton = button('Encerrar', () => confirm('Encerrar a viagem?', 'Ela fica salva no histórico.', 'Encerrar', () => {
      const id = native.tripStop();
      refresh();
      openTrip(id);
    }));
    const tripControls = h('div', { class: 'row' }, startButton, pauseButton, stopButton);
    const extraControls = h('div', { class: 'row' }, button('Para-brisa', () => window.__open('windshield')), button('Limite', chooseLimit), button('Unidade', chooseUnit));
    const panelView = h('div', { class: 'split' }, dial.canvas, h('div', { class: 'body', style: 'padding:0' }, tripControls, live.element, extraControls));

    const speedChart = new Surface('chart');
    const sprint = readouts([['last60', '0 a 60 km/h'], ['best60', 'Melhor 0 a 60'], ['last100', '0 a 100 km/h'], ['best100', 'Melhor 0 a 100'], ['ascent', 'Subida'], ['descent', 'Descida'], ['coordinates', 'Coordenadas'], ['clock', 'Hora do GPS']]);
    const tripView = h('div', { class: 'body', style: 'padding:0' }, speedChart.canvas, sprint.element,
      h('p', { class: 'note' }, 'Para o 0 a 100, pare por completo e arranque. O GPS mede uma vez por segundo, então o tempo é estimado, com erro de alguns décimos.'));

    const sky = new Surface('dial');
    const satelliteList = h('div', { class: 'list' });
    const satelliteView = h('div', { class: 'body', style: 'padding:0' }, sky.canvas, satelliteList);
    const historyView = h('div', { class: 'list' });
    const views = { panel: panelView, trip: tripView, satellites: satelliteView, history: historyView };
    const show = () => {
      holder.replaceChildren(views[tab]);
      if (tab === 'history') {
        fillHistory();
      }
    };

    function refresh() {
      state = JSON.parse(native.gpsState(tab === 'satellites'));
      const { fix, trip } = state;
      status.update(state);
      const speed = currentSpeed(state);
      if (speed !== null && (!trip || trip.running)) {
        speeds.push(speed * factor());
        speeds = speeds.slice(-600);
      }
      startButton.hidden = Boolean(trip);
      pauseButton.hidden = !trip;
      stopButton.hidden = !trip;
      if (trip) {
        pauseButton.textContent = trip.running ? 'Pausar' : 'Continuar';
      }
      live.set('max', trip ? speedText(trip.maxSpeed) : '-');
      live.set('average', trip ? speedText(trip.averageSpeed, 1) : '-');
      live.set('distance', trip ? distanceText(trip.distance) : '-');
      live.set('moving', trip ? clockText(trip.movingMs) : '-');
      live.set('elapsed', trip ? clockText(trip.elapsedMs) : '-');
      live.set('altitude', fix && fix.altitude !== null ? `${format(fix.altitude)} m` : '-');
      live.set('bearing', fix && fix.bearing !== null && speed ? `${format(fix.bearing)}° ${cardinal(fix.bearing)}` : '-');
      live.set('accuracy', fix && fix.accuracy !== null ? `± ${format(fix.accuracy)} m` : '-');
      live.set('satellites', `${state.satellitesUsed || 0} de ${state.satellitesVisible || 0}`);
      if (tab === 'trip') {
        for (const key of ['last60', 'best60', 'last100', 'best100']) {
          sprint.set(key, state.sprint?.[key] ? `${format(state.sprint[key], 1)} s` : '-');
        }
        sprint.set('ascent', trip ? `${format(trip.ascent)} m` : '-');
        sprint.set('descent', trip ? `${format(trip.descent)} m` : '-');
        sprint.set('coordinates', fix ? `${fix.latitude.toFixed(5)}, ${fix.longitude.toFixed(5)}` : '-');
        sprint.set('clock', fix ? new Date(fix.time).toLocaleTimeString('pt-BR') : '-');
        plot(speedChart, speeds.length ? speeds : [0], 'accent', `Velocidade recente (${unitName()})`);
      }
      if (tab === 'satellites') {
        drawSky(sky, state.satellites || []);
        satelliteList.replaceChildren(...(state.satellites || []).slice().sort((a, b) => b[2] - a[2]).map(([id, system, strength, elevation, azimuth, used]) => h('div', {},
          h('span', { class: 'name' }, `${CONSTELLATIONS[system] || 'Outro'} ${id}`, h('small', {}, `${format(elevation)}° de altura, ${format(azimuth)}° ${cardinal(azimuth)}`)),
          h('span', { class: `value ${used ? 'ok' : ''}` }, `${format(strength)} dB-Hz${used ? ', em uso' : ''}`))));
      }
    }

    function chooseUnit() {
      sheet('Unidade', (close) => Object.entries(UNITS).map(([key, [name]]) => button(name, () => {
        limit = Math.round((limit / factor()) * UNITS[key][1]);
        unit = key;
        speeds = [];
        preferences.set('speedUnit', key);
        preferences.set('speedLimit', limit);
        applyLimit();
        refresh();
        close();
      }, key === unit ? 'on' : '')));
    }

    function chooseLimit() {
      sheet(`Aviso de velocidade (${unitName()})`, (close) => {
        const input = h('input', { class: 'field', type: 'number', inputmode: 'numeric', min: 0, max: 400, value: limit || '', placeholder: 'sem limite', 'aria-label': 'Limite' });
        const save = (value) => {
          limit = clamp(Math.round(Number(value) || 0), 0, 400);
          preferences.set('speedLimit', limit);
          applyLimit();
          close();
        };

        return [h('p', { class: 'note' }, 'Passou do limite, o app apita, inclusive com a viagem gravando em segundo plano.'), input,
          h('div', { class: 'wrap' }, [40, 60, 80, 100, 110, 120].map((value) => button(String(value), () => save(value)))),
          h('div', { class: 'row' }, button('Sem limite', () => save(0)), button('Salvar', () => save(input.value), 'primary'))];
      });
    }

    function fillHistory() {
      const trips = JSON.parse(native.tripList());
      const total = trips.reduce((sum, trip) => sum + trip.distance, 0);
      historyView.replaceChildren(...(trips.length === 0 ? [h('p', { class: 'note' }, 'Nenhuma viagem ainda. Toque em Iniciar viagem no Painel.')] : [
        h('div', {}, h('span', { class: 'name' }, 'Total rodado'), h('b', { class: 'value' }, distanceText(total))),
        ...trips.map((trip) => h('button', { onclick: () => openTrip(trip.id) },
          h('span', { class: 'name' }, new Date(Number(trip.id)).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }), h('small', {}, `${clockText(trip.elapsedMs)}, máxima ${speedText(trip.maxSpeed)}`)),
          h('span', { class: 'value' }, distanceText(trip.distance)))),
      ]));
    }

    function openTrip(id) {
      const trip = JSON.parse(native.tripList()).find((candidate) => candidate.id === id);
      if (!trip) {
        return;
      }
      const points = native.tripPoints(id, 1200).split('\n').filter(Boolean).map((row) => row.split(',').map(Number));
      sheet(new Date(Number(id)).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' }), (close) => {
        const track = new Surface('track');
        const speedPlot = new Surface('chart');
        const altitudePlot = new Surface('chart');
        const summary = readouts([['distance', 'Distância'], ['elapsed', 'Tempo total'], ['moving', 'Andando'], ['average', 'Média andando'], ['max', 'Máxima'], ['climb', 'Subida / descida']]);
        summary.set('distance', distanceText(trip.distance));
        summary.set('elapsed', clockText(trip.elapsedMs));
        summary.set('moving', clockText(trip.movingMs));
        summary.set('average', speedText(trip.averageSpeed, 1));
        summary.set('max', speedText(trip.maxSpeed));
        summary.set('climb', `${format(trip.ascent)} / ${format(trip.descent)} m`);
        requestAnimationFrame(() => {
          drawTrack(track, points);
          plot(speedPlot, points.length ? points.map((point) => point[4] * factor()) : [0], 'accent', `Velocidade (${unitName()})`);
          const altitudes = points.map((point) => point[3]).filter(Number.isFinite);
          const base = altitudes.length ? Math.min(...altitudes) : 0;
          plot(altitudePlot, altitudes.length ? altitudes.map((value) => value - base) : [0], 'z', `Altitude acima de ${format(base)} m`);
        });

        return [summary.element, track.canvas, speedPlot.canvas, altitudePlot.canvas,
          h('div', { class: 'row' }, button('GPX (mapas)', () => native.tripExport(id, 'gpx')), button('CSV (planilha)', () => native.tripExport(id, 'csv'))),
          h('div', { class: 'row' }, button('Apagar', () => confirm('Apagar esta viagem?', 'Não dá para desfazer.', 'Apagar', () => {
            if (native.tripDelete(id)) {
              close();
              show();
            } else {
              toast('Encerre a viagem antes de apagar.');
            }
          })), button('Fechar', close, 'primary'))];
      });
    }

    ensurePermission('ACCESS_FINE_LOCATION').then(() => { if (life.open) { native.gpsWanted(true); } });
    life.onClose(() => native.gpsWanted(false));
    applyLimit();
    root.append(status.element, segmented([['panel', 'Painel'], ['trip', 'Viagem'], ['satellites', 'Satélites'], ['history', 'Histórico']], tab, (choice) => { tab = choice; show(); refresh(); }), holder);
    show();
    life.every(500, refresh);
    life.frame(() => {
      const speed = currentSpeed(state);
      needle += ((speed || 0) * factor() - needle) * 0.12;
      if (tab === 'panel') {
        drawDial(dial, needle, speed === null ? null : speed * factor(), limit, unitName());
      }
    });
  },
};

function drawDial(surface, needle, speed, limit, unitName) {
  const context = surface.begin();
  const palette = colors();
  const middle = surface.width / 2;
  const radius = middle - 6;
  const size = Math.min(1, radius / 170);
  const top = SCALES.find((scale) => Math.max(needle, limit) <= scale * 0.95) || SCALES[SCALES.length - 1];
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  const angle = (value) => start + clamp(value / top, 0, 1) * sweep;
  circle(context, middle, middle, radius, { fill: palette.panel, stroke: palette.line });
  if (limit) {
    context.beginPath();
    context.arc(middle, middle, radius - 9, angle(limit), start + sweep);
    context.strokeStyle = palette.accent;
    context.lineWidth = 8;
    context.stroke();
  }
  const pointer = angle(needle);
  line(context, middle + Math.cos(pointer) * radius * 0.42, middle + Math.sin(pointer) * radius * 0.42, middle + Math.cos(pointer) * (radius - 26), middle + Math.sin(pointer) * (radius - 26), palette.accent, 5);
  const step = top / 40;
  context.lineJoin = 'round';
  for (let mark = 0; mark <= 40; mark += 1) {
    const major = mark % 5 === 0;
    const direction = angle(mark * step);
    const inner = radius - (major ? 28 : 18) * size;
    line(context, middle + Math.cos(direction) * inner, middle + Math.sin(direction) * inner, middle + Math.cos(direction) * (radius - 8), middle + Math.sin(direction) * (radius - 8), major ? palette.ink : palette.mute, major ? 2.4 : 1);
    if (major) {
      const [x, y] = [middle + Math.cos(direction) * (radius - 48 * size), middle + Math.sin(direction) * (radius - 48 * size)];
      context.font = `500 ${17 * size}px Roboto, system-ui, sans-serif`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.strokeStyle = palette.panel;
      context.lineWidth = 7;
      context.strokeText(format(mark * step), x, y);
      text(context, format(mark * step), x, y, { size: 17 * size, weight: 500 });
    }
  }
  const over = limit > 0 && speed !== null && speed > limit;
  text(context, speed === null ? '--' : format(speed), middle, middle, { size: radius * 0.46, weight: 500, color: over ? palette.accent : palette.ink });
  text(context, unitName, middle, middle + radius * 0.34, { size: 18 * size, color: palette.mute });
}

function drawSky(surface, satellites) {
  const context = surface.begin();
  const palette = colors();
  const middle = surface.width / 2;
  const radius = middle - 26;
  for (const elevation of [0, 30, 60]) {
    circle(context, middle, middle, radius * (1 - elevation / 90), { stroke: palette.line, fill: elevation === 0 ? palette.panel : undefined });
  }
  [['N', 0, -1], ['L', 1, 0], ['S', 0, 1], ['O', -1, 0]].forEach(([letter, x, y]) => text(context, letter, middle + x * (radius + 14), middle + y * (radius + 14), { size: 16, weight: 500 }));
  for (const [id, , , elevation, azimuth, used] of satellites) {
    const distance = radius * (1 - elevation / 90);
    const direction = ((azimuth - 90) * Math.PI) / 180;
    const x = middle + Math.cos(direction) * distance;
    const y = middle + Math.sin(direction) * distance;
    circle(context, x, y, 13, used ? { fill: palette.ok } : { stroke: palette.mute, width: 1.5 });
    text(context, String(id), x, y, { size: 12, weight: 500, color: used ? palette.panel : palette.mute });
  }
}

function drawTrack(surface, points) {
  const context = surface.begin();
  const palette = colors();
  if (points.length < 2) {
    text(context, 'Sem pontos suficientes para desenhar', surface.width / 2, surface.height / 2, { color: palette.mute });
    return;
  }
  const shrink = Math.cos((points[0][1] * Math.PI) / 180);
  const flat = points.map((point) => [point[2] * shrink, -point[1], point[4]]);
  const bounds = [0, 1].map((axis) => [Math.min(...flat.map((point) => point[axis])), Math.max(...flat.map((point) => point[axis]))]);
  const scale = Math.min((surface.width - 40) / (bounds[0][1] - bounds[0][0] || 1e-9), (surface.height - 40) / (bounds[1][1] - bounds[1][0] || 1e-9));
  const place = (point) => [0, 1].map((axis) => [surface.width, surface.height][axis] / 2 + (point[axis] - (bounds[axis][0] + bounds[axis][1]) / 2) * scale);
  context.beginPath();
  flat.forEach((point, position) => {
    const [x, y] = place(point);
    if (position === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  });
  context.strokeStyle = palette.accent;
  context.lineWidth = 3;
  context.lineJoin = 'round';
  context.stroke();
  circle(context, ...place(flat[0]), 7, { fill: palette.ok });
  circle(context, ...place(flat[flat.length - 1]), 7, { fill: palette.ink });
}
