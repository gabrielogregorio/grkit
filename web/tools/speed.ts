import { last } from '../core/list.ts';
import type { Satellite, Trip } from '../core/answers.ts';
import { ensurePermission, native, phone } from '../core/native.ts';
import { preferences } from '../core/settings.ts';
import { button, confirm, format, h, readouts, segmented, setWindow, sheet, toast, type Tool } from '../core/ui.ts';
import { Surface, circle, colors, line, plot, polyline, text } from '../core/draw.ts';
import { gpsStatus } from '../core/gps-status.ts';
import { SPEED_SCALES, SPEED_UNITS, currentSpeed, type SpeedScale } from '../core/gps.ts';
import { cardinal, clamp, clockText } from '../core/math.ts';
import type { Coordinates, Point } from '../core/types.ts';
import { at } from '../core/vectors.ts';

const SCALES = [40, 80, 120, 180, 240];
const LARGEST_SCALE = 360;
const LIMITS = [40, 60, 80, 100, 110, 120];
const KEPT_SPEEDS = 600;
const TRACK_POINTS = 1200;
const TABS = [
  ['panel', 'Painel'],
  ['trip', 'Viagem'],
  ['satellites', 'Satélites'],
  ['history', 'Histórico'],
] as const;
type Tab = (typeof TABS)[number][0];
const CONSTELLATIONS: Readonly<Record<number, string>> = {
  1: 'GPS',
  2: 'SBAS',
  3: 'GLONASS',
  4: 'QZSS',
  5: 'BeiDou',
  6: 'Galileo',
  7: 'NavIC',
};

interface TripPoint extends Coordinates {
  readonly altitude: number;
  readonly speed: number;
}

/** Rows of "time,latitude,longitude,altitude,speed,...". */
function readPoints(id: string): TripPoint[] {
  return native
    .tripPoints(id, TRACK_POINTS)
    .split('\n')
    .filter(Boolean)
    .map((row) => {
      const [, latitude = 0, longitude = 0, altitude = NaN, speed = 0] = row.split(',').map(Number);

      return { latitude, longitude, altitude, speed };
    });
}

function speedText(metersPerSecond: number, { factor, name }: SpeedScale, digits = 0): string {
  return `${format(metersPerSecond * factor, digits)} ${name}`;
}

function distanceText(meters: number, { longMeters, longName }: SpeedScale): string {
  return `${format(meters / longMeters, meters < 100000 ? 2 : 1)} ${longName}`;
}

const secondsText = (seconds: number | null): string => (seconds ? `${format(seconds, 1)} s` : '-');

function satelliteRow({ id, constellation, strength, elevation, azimuth, used }: Satellite): HTMLElement {
  return h(
    'div',
    {},
    h(
      'span',
      { class: 'name' },
      `${CONSTELLATIONS[constellation] ?? 'Outro'} ${id}`,
      h('small', {}, `${format(elevation)}° de altura, ${format(azimuth)}° ${cardinal(azimuth)}`),
    ),
    h('span', { class: `value ${used ? 'ok' : ''}` }, `${format(strength)} dB-Hz${used ? ', em uso' : ''}`),
  );
}

export const speedTool: Tool = {
  id: 'speed',
  title: 'Velocímetro',
  icon: 'speed',
  mount(root, life) {
    setWindow({ orientation: 'any', keepOn: true });
    let tab: Tab = 'panel';
    let unit = preferences.get('speedUnit');
    let limit = preferences.get('speedLimit');
    let state = phone.gpsState();
    let needle = 0;
    let speeds: number[] = [];
    const scale = (): SpeedScale => SPEED_SCALES[unit];
    const applyLimit = (): void => native.gpsLimit(limit / scale().factor);

    const status = gpsStatus({ hideWhenFixed: true });
    const holder = h('div', { class: 'body', style: 'padding:0' });
    const dial = new Surface('dial');
    const live = readouts([
      ['max', 'Máxima'],
      ['average', 'Média andando'],
      ['distance', 'Distância'],
      ['moving', 'Tempo andando'],
      ['elapsed', 'Tempo total'],
      ['altitude', 'Altitude'],
      ['bearing', 'Direção'],
      ['accuracy', 'Precisão'],
      ['satellites', 'Satélites'],
    ]);
    const startTrip = async (): Promise<void> => {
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
    };
    const startButton = button('Iniciar viagem', () => void startTrip(), 'primary');
    const pauseButton = button('Pausar', () => {
      native.tripPause(state.trip?.running ?? false);
      refresh();
    });
    const stopButton = button('Encerrar', () =>
      confirm('Encerrar a viagem?', 'Ela fica salva no histórico.', 'Encerrar', () => {
        const id = native.tripStop();
        refresh();
        openTrip(id);
      }),
    );
    const tripControls = h('div', { class: 'row' }, startButton, pauseButton, stopButton);
    const extraControls = h(
      'div',
      { class: 'row' },
      button('Para-brisa', () => window.__open('windshield')),
      button('Limite', chooseLimit),
      button('Unidade', chooseUnit),
    );
    const panelView = h(
      'div',
      { class: 'split' },
      dial.canvas,
      h('div', { class: 'body', style: 'padding:0' }, tripControls, live.element, extraControls),
    );

    const speedChart = new Surface('chart');
    const sprint = readouts([
      ['last60', '0 a 60 km/h'],
      ['best60', 'Melhor 0 a 60'],
      ['last100', '0 a 100 km/h'],
      ['best100', 'Melhor 0 a 100'],
      ['ascent', 'Subida'],
      ['descent', 'Descida'],
      ['coordinates', 'Coordenadas'],
      ['clock', 'Hora do GPS'],
    ]);
    const tripView = h(
      'div',
      { class: 'body', style: 'padding:0' },
      speedChart.canvas,
      sprint.element,
      h(
        'p',
        { class: 'note' },
        'Para o 0 a 100, pare por completo e arranque. O GPS mede uma vez por segundo, então o tempo é estimado, com erro de alguns décimos.',
      ),
    );

    const sky = new Surface('dial');
    const satelliteList = h('div', { class: 'list' });
    const satelliteView = h('div', { class: 'body', style: 'padding:0' }, sky.canvas, satelliteList);
    const historyView = h('div', { class: 'list' });
    const views: Readonly<Record<Tab, HTMLElement>> = {
      panel: panelView,
      trip: tripView,
      satellites: satelliteView,
      history: historyView,
    };
    const show = (): void => {
      holder.replaceChildren(views[tab]);
      if (tab === 'history') {
        fillHistory();
      }
    };

    function refresh(): void {
      state = phone.gpsState(tab === 'satellites');
      const { fix, trip } = state;
      status.update(state);
      const speed = currentSpeed(fix);
      if (speed !== null && (!trip || trip.running)) {
        speeds.push(speed * scale().factor);
        speeds = speeds.slice(-KEPT_SPEEDS);
      }
      startButton.hidden = Boolean(trip);
      pauseButton.hidden = !trip;
      stopButton.hidden = !trip;
      if (trip) {
        pauseButton.textContent = trip.running ? 'Pausar' : 'Continuar';
      }
      live.set('max', trip ? speedText(trip.maxSpeed, scale()) : '-');
      live.set('average', trip ? speedText(trip.averageSpeed, scale(), 1) : '-');
      live.set('distance', trip ? distanceText(trip.distance, scale()) : '-');
      live.set('moving', trip ? clockText(trip.movingMs) : '-');
      live.set('elapsed', trip ? clockText(trip.elapsedMs) : '-');
      live.set('altitude', typeof fix?.altitude === 'number' ? `${format(fix.altitude)} m` : '-');
      live.set(
        'bearing',
        typeof fix?.bearing === 'number' && speed ? `${format(fix.bearing)}° ${cardinal(fix.bearing)}` : '-',
      );
      live.set('accuracy', typeof fix?.accuracy === 'number' ? `± ${format(fix.accuracy)} m` : '-');
      live.set('satellites', `${state.satellitesUsed} de ${state.satellitesVisible}`);
      if (tab === 'trip') {
        for (const key of ['last60', 'best60', 'last100', 'best100'] as const) {
          sprint.set(key, secondsText(state.sprint[key]));
        }
        sprint.set('ascent', trip ? `${format(trip.ascent)} m` : '-');
        sprint.set('descent', trip ? `${format(trip.descent)} m` : '-');
        sprint.set('coordinates', fix ? `${fix.latitude.toFixed(5)}, ${fix.longitude.toFixed(5)}` : '-');
        sprint.set('clock', fix ? new Date(fix.time).toLocaleTimeString('pt-BR') : '-');
        plot(speedChart, speeds.length ? speeds : [0], 'accent', `Velocidade recente (${scale().name})`);
      }
      if (tab === 'satellites') {
        drawSky(sky, state.satellites);
        satelliteList.replaceChildren(
          ...[...state.satellites].sort((a, b) => b.strength - a.strength).map(satelliteRow),
        );
      }
    }

    function chooseUnit(): void {
      sheet('Unidade', (close) =>
        SPEED_UNITS.map((key) =>
          button(
            SPEED_SCALES[key].name,
            () => {
              limit = Math.round((limit / scale().factor) * SPEED_SCALES[key].factor);
              unit = key;
              speeds = [];
              preferences.set('speedUnit', key);
              preferences.set('speedLimit', limit);
              applyLimit();
              refresh();
              close();
            },
            key === unit ? 'on' : '',
          ),
        ),
      );
    }

    function chooseLimit(): void {
      sheet(`Aviso de velocidade (${scale().name})`, (close) => {
        const input = h('input', {
          class: 'field',
          type: 'number',
          inputmode: 'numeric',
          min: 0,
          max: 400,
          value: limit || '',
          placeholder: 'sem limite',
          'aria-label': 'Limite',
        });
        const save = (value: number): void => {
          limit = clamp(Math.round(value || 0), 0, 400);
          preferences.set('speedLimit', limit);
          applyLimit();
          close();
        };

        return [
          h('p', { class: 'note' }, 'Passou do limite, o app apita, inclusive com a viagem gravando em segundo plano.'),
          input,
          h(
            'div',
            { class: 'wrap' },
            LIMITS.map((value) => button(String(value), () => save(value))),
          ),
          h(
            'div',
            { class: 'row' },
            button('Sem limite', () => save(0)),
            button('Salvar', () => save(Number(input.value)), 'primary'),
          ),
        ];
      });
    }

    function fillHistory(): void {
      const trips = phone.trips();
      const total = trips.reduce((sum, trip) => sum + trip.distance, 0);
      if (trips.length === 0) {
        historyView.replaceChildren(
          h('p', { class: 'note' }, 'Nenhuma viagem ainda. Toque em Iniciar viagem no Painel.'),
        );

        return;
      }
      historyView.replaceChildren(
        h(
          'div',
          {},
          h('span', { class: 'name' }, 'Total rodado'),
          h('b', { class: 'value' }, distanceText(total, scale())),
        ),
        ...trips.map((trip) =>
          h(
            'button',
            { onclick: () => openTrip(trip.id) },
            h(
              'span',
              { class: 'name' },
              new Date(Number(trip.id)).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }),
              h('small', {}, `${clockText(trip.elapsedMs)}, máxima ${speedText(trip.maxSpeed, scale())}`),
            ),
            h('span', { class: 'value' }, distanceText(trip.distance, scale())),
          ),
        ),
      );
    }

    function openTrip(id: string): void {
      const trip: Trip | undefined = phone.trips().find((candidate) => candidate.id === id);
      if (!trip) {
        return;
      }
      const points = readPoints(id);
      sheet(new Date(Number(id)).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' }), (close) => {
        const track = new Surface('track');
        const speedPlot = new Surface('chart');
        const altitudePlot = new Surface('chart');
        const summary = readouts([
          ['distance', 'Distância'],
          ['elapsed', 'Tempo total'],
          ['moving', 'Andando'],
          ['average', 'Média andando'],
          ['max', 'Máxima'],
          ['climb', 'Subida / descida'],
        ]);
        summary.set('distance', distanceText(trip.distance, scale()));
        summary.set('elapsed', clockText(trip.elapsedMs));
        summary.set('moving', clockText(trip.movingMs));
        summary.set('average', speedText(trip.averageSpeed, scale(), 1));
        summary.set('max', speedText(trip.maxSpeed, scale()));
        summary.set('climb', `${format(trip.ascent)} / ${format(trip.descent)} m`);
        requestAnimationFrame(() => {
          drawTrack(track, points);
          plot(
            speedPlot,
            points.length ? points.map((point) => point.speed * scale().factor) : [0],
            'accent',
            `Velocidade (${scale().name})`,
          );
          const altitudes = points.map((point) => point.altitude).filter(Number.isFinite);
          const base = altitudes.length ? Math.min(...altitudes) : 0;
          plot(
            altitudePlot,
            altitudes.length ? altitudes.map((value) => value - base) : [0],
            'z',
            `Altitude acima de ${format(base)} m`,
          );
        });

        return [
          summary.element,
          track.canvas,
          speedPlot.canvas,
          altitudePlot.canvas,
          h(
            'div',
            { class: 'row' },
            button('GPX (mapas)', () => native.tripExport(id, 'gpx')),
            button('CSV (planilha)', () => native.tripExport(id, 'csv')),
          ),
          h(
            'div',
            { class: 'row' },
            button('Apagar', () =>
              confirm('Apagar esta viagem?', 'Não dá para desfazer.', 'Apagar', () => {
                if (native.tripDelete(id)) {
                  close();
                  show();
                } else {
                  toast('Encerre a viagem antes de apagar.');
                }
              }),
            ),
            button('Fechar', close, 'primary'),
          ),
        ];
      });
    }

    void ensurePermission('ACCESS_FINE_LOCATION').then(() => {
      if (life.open) {
        native.gpsWanted(true);
      }
    });
    life.onClose(() => native.gpsWanted(false));
    applyLimit();
    root.append(
      status.element,
      segmented(TABS, tab, (choice) => {
        tab = choice;
        show();
        refresh();
      }),
      holder,
    );
    show();
    life.every(500, refresh);
    life.frame(() => {
      const speed = currentSpeed(state.fix);
      needle += ((speed ?? 0) * scale().factor - needle) * 0.12;
      if (tab === 'panel') {
        drawDial(dial, {
          needle,
          speed: speed === null ? null : speed * scale().factor,
          limit,
          unitName: scale().name,
        });
      }
    });
  },
};

interface DialReading {
  readonly needle: number;
  readonly speed: number | null;
  readonly limit: number;
  readonly unitName: string;
}

function drawDial(surface: Surface, { needle, speed, limit, unitName }: DialReading): void {
  const context = surface.begin();
  const palette = colors();
  const middle = surface.width / 2;
  const radius = middle - 6;
  const size = Math.min(1, radius / 170);
  const top = SCALES.find((scale) => Math.max(needle, limit) <= scale * 0.95) ?? LARGEST_SCALE;
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  const angle = (value: number): number => start + clamp(value / top, 0, 1) * sweep;
  circle(context, middle, middle, radius, { fill: palette.panel, stroke: palette.line });
  if (limit) {
    context.beginPath();
    context.arc(middle, middle, radius - 9, angle(limit), start + sweep);
    context.strokeStyle = palette.accent;
    context.lineWidth = 8;
    context.stroke();
  }
  const pointer = angle(needle);
  line(
    context,
    middle + Math.cos(pointer) * radius * 0.42,
    middle + Math.sin(pointer) * radius * 0.42,
    middle + Math.cos(pointer) * (radius - 26),
    middle + Math.sin(pointer) * (radius - 26),
    palette.accent,
    5,
  );
  const step = top / 40;
  context.lineJoin = 'round';
  for (let mark = 0; mark <= 40; mark += 1) {
    const major = mark % 5 === 0;
    const direction = angle(mark * step);
    const inner = radius - (major ? 28 : 18) * size;
    line(
      context,
      middle + Math.cos(direction) * inner,
      middle + Math.sin(direction) * inner,
      middle + Math.cos(direction) * (radius - 8),
      middle + Math.sin(direction) * (radius - 8),
      major ? palette.ink : palette.mute,
      major ? 2.4 : 1,
    );
    if (major) {
      const [x, y] = [
        middle + Math.cos(direction) * (radius - 48 * size),
        middle + Math.sin(direction) * (radius - 48 * size),
      ];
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
  text(context, speed === null ? '--' : format(speed), middle, middle, {
    size: radius * 0.46,
    weight: 500,
    color: over ? palette.accent : palette.ink,
  });
  text(context, unitName, middle, middle + radius * 0.34, { size: 18 * size, color: palette.mute });
}

const SKY_LETTERS = [
  { letter: 'N', x: 0, y: -1 },
  { letter: 'L', x: 1, y: 0 },
  { letter: 'S', x: 0, y: 1 },
  { letter: 'O', x: -1, y: 0 },
];

function drawSky(surface: Surface, satellites: readonly Satellite[]): void {
  const context = surface.begin();
  const palette = colors();
  const middle = surface.width / 2;
  const radius = middle - 26;
  for (const elevation of [0, 30, 60]) {
    circle(context, middle, middle, radius * (1 - elevation / 90), {
      stroke: palette.line,
      fill: elevation === 0 ? palette.panel : undefined,
    });
  }
  SKY_LETTERS.forEach(({ letter, x, y }) =>
    text(context, letter, middle + x * (radius + 14), middle + y * (radius + 14), { size: 16, weight: 500 }),
  );
  for (const { id, elevation, azimuth, used } of satellites) {
    const distance = radius * (1 - elevation / 90);
    const direction = ((azimuth - 90) * Math.PI) / 180;
    const x = middle + Math.cos(direction) * distance;
    const y = middle + Math.sin(direction) * distance;
    circle(context, x, y, 13, used ? { fill: palette.ok } : { stroke: palette.mute, width: 1.5 });
    text(context, String(id), x, y, { size: 12, weight: 500, color: used ? palette.panel : palette.mute });
  }
}

function drawTrack(surface: Surface, points: readonly TripPoint[]): void {
  const context = surface.begin();
  const palette = colors();
  const { width, height } = surface;
  if (points.length < 2) {
    text(context, 'Sem pontos suficientes para desenhar', width / 2, height / 2, { color: palette.mute });

    return;
  }
  // A degree of longitude is shorter away from the equator.
  const shrink = Math.cos(
    (at(
      points.map(({ latitude }) => latitude),
      0,
    ) *
      Math.PI) /
      180,
  );
  const flat = points.map(({ latitude, longitude }) => ({ x: longitude * shrink, y: -latitude }));
  const across = rangeOf(flat.map(({ x }) => x));
  const down = rangeOf(flat.map(({ y }) => y));
  const scale = Math.min((width - 40) / across.size, (height - 40) / down.size);
  const placed: Point[] = flat.map(({ x, y }) => ({
    x: width / 2 + (x - across.middle) * scale,
    y: height / 2 + (y - down.middle) * scale,
  }));
  polyline(context, placed);
  context.strokeStyle = palette.accent;
  context.lineWidth = 3;
  context.lineJoin = 'round';
  context.stroke();
  const [start, end] = [placed[0], last(placed)];
  if (start && end) {
    circle(context, start.x, start.y, 7, { fill: palette.ok });
    circle(context, end.x, end.y, 7, { fill: palette.ink });
  }
}

function rangeOf(values: readonly number[]): { readonly middle: number; readonly size: number } {
  const [low, high] = [Math.min(...values), Math.max(...values)];

  return { middle: (low + high) / 2, size: high - low || 1e-9 };
}
