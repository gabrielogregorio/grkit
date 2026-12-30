import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert } from 'react-native';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { answerPermissions } from '@test/permissions';
import { createRecordingPen } from '@test/recording-pen';
import { SPEED_SCALES, speedLimitSetting, speedUnitSetting } from '@/shared/location/speed';
import { DARK } from '@/shared/theme/palette';
import { toast } from '@/shared/ui/toast';
import { drawSky } from './draw-sky';
import { drawSpeed } from './draw-speed';
import { drawTrack } from './draw-track';
import { SpeedScreen } from './speed-screen';
import { distanceText, secondsText, speedText } from './texts';
import { readTripPoints } from './trip-points';

const FIX = { latitude: -20, longitude: -50, speed: 20, bearing: 90, altitude: 400, accuracy: 4, time: 0, ageMs: 100 };
const TRIP = {
  id: '1767000000000',
  running: true,
  distance: 12340,
  elapsedMs: 600000,
  movingMs: 500000,
  maxSpeed: 30,
  averageSpeed: 20,
  ascent: 50,
  descent: 40,
};
const SIZE = { width: 300, height: 300 };
const confirmed = () =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.at(-1)?.onPress?.();
  });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  speedUnitSetting.reset();
  speedLimitSetting.reset();
  answerPermissions(true);
});
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

test('starts, pauses and finishes a trip', async () => {
  confirmed();
  fakePhone.answer({ gps: { permission: true, enabled: true, fix: FIX }, trips: [TRIP] });
  await render(<SpeedScreen />);
  await fireEvent.press(screen.getByText('Iniciar viagem'));
  await advance(10);
  expect(nativePhone.tripStart).toHaveBeenCalled();
  fakePhone.answer({ gps: { permission: true, enabled: true, fix: FIX, trip: TRIP } });
  await advance(600);
  expect(screen.getByText('108 km/h')).toBeOnTheScreen();
  expect(screen.getByText('90° L')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Pausar'));
  expect(nativePhone.tripPause).toHaveBeenCalledWith(true);
  nativePhone.tripStop.mockReturnValueOnce(TRIP.id);
  await fireEvent.press(screen.getByText('Encerrar'));
  expect(screen.getByText('GPX (mapas)')).toBeOnTheScreen();
});

test('exports and deletes a trip of the history', async () => {
  confirmed();
  fakePhone.answer({ trips: [TRIP] });
  nativePhone.tripPoints.mockReturnValue('0,-20,-50,400,10,0,4\n1,-20.001,-50.001,,12,0,4');
  await render(<SpeedScreen />);
  await fireEvent.press(screen.getByText('Histórico'));
  expect(screen.getAllByText('12,34 km')).toHaveLength(2);
  await fireEvent.press(screen.getByText(/máxima 108 km\/h/));
  await fireEvent.press(screen.getByText('GPX (mapas)'));
  nativePhone.tripExport.mockResolvedValueOnce(false);
  await fireEvent.press(screen.getByText('CSV (planilha)'));
  await advance(1);
  expect(toast).toHaveBeenLastCalledWith('Não consegui salvar o arquivo.');
  nativePhone.tripDelete.mockReturnValueOnce(false);
  await fireEvent.press(screen.getByText('Apagar'));
  expect(toast).toHaveBeenLastCalledWith('Encerre a viagem antes de apagar.');
  fakePhone.answer({ trips: [] });
  await fireEvent.press(screen.getByText('Apagar'));
  expect(screen.getByText(/Nenhuma viagem ainda/)).toBeOnTheScreen();
  nativePhone.tripPoints.mockReturnValue('');
});

test('changes the limit and the unit together', async () => {
  const push = jest.spyOn(router, 'push').mockImplementation();
  await render(<SpeedScreen />);
  await fireEvent.press(screen.getByText('Limite'));
  await fireEvent.press(screen.getByText('80'));
  expect(nativePhone.gpsLimit).toHaveBeenLastCalledWith(80 / 3.6);
  await fireEvent.press(screen.getByText('Unidade'));
  await fireEvent.press(screen.getByText('mph'));
  expect(speedLimitSetting.read()).toBe(50);
  await fireEvent.press(screen.getByText('Limite'));
  await fireEvent.changeText(screen.getByLabelText('Limite'), '999');
  await fireEvent.press(screen.getByText('Salvar'));
  expect(speedLimitSetting.read()).toBe(400);
  await fireEvent.press(screen.getByText('Limite'));
  await fireEvent.press(screen.getByText('Sem limite'));
  expect(nativePhone.gpsLimit).toHaveBeenLastCalledWith(0);
  await fireEvent.press(screen.getByText('Para-brisa'));
  expect(push).toHaveBeenCalledWith('/windshield');
});

test('shows the sprint and the satellites', async () => {
  const satellites = [
    [12, 1, 30, 45, 90, 1],
    [70, 99, 40, 10, 180, 0],
  ];
  fakePhone.answer({
    gps: {
      permission: true,
      enabled: true,
      fix: FIX,
      satellites,
      sprint: { last60: 4.2, best60: 4, last100: null, best100: null },
    },
  });
  await render(<SpeedScreen />);
  await fireEvent.press(screen.getByText('Viagem'));
  await advance(600);
  expect(screen.getByText('4,2 s')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Satélites'));
  expect(screen.getByText('GPS 12')).toBeOnTheScreen();
  expect(screen.getByText('40 dB-Hz')).toBeOnTheScreen();
  expect(screen.getByText('30 dB-Hz, em uso')).toBeOnTheScreen();
});

test('drawings', () => {
  const { pen, texts, colors } = createRecordingPen();
  drawSpeed(pen, SIZE, { needle: 70, speed: 130, limit: 110, unitName: 'km/h' }, DARK);
  expect(texts).toEqual(expect.arrayContaining(['0', '120', '130', 'km/h']));
  expect(colors).toContain(DARK.accent);
  drawSpeed(pen, SIZE, { needle: 0, speed: null, limit: 0, unitName: 'km/h' }, DARK);
  expect(texts).toContain('--');
  drawTrack(pen, SIZE, [], DARK);
  expect(texts).toContain('Sem pontos suficientes para desenhar');
  drawTrack(
    pen,
    SIZE,
    [
      { latitude: 0, longitude: 0 },
      { latitude: 1, longitude: 1 },
    ],
    DARK,
  );
  drawSky(pen, SIZE, [{ id: 7, constellation: 1, strength: 30, elevation: 40, azimuth: 0, used: true }], DARK);
  expect(texts).toContain('7');
});

test('texts and points', () => {
  expect(speedText(10, SPEED_SCALES.kmh)).toBe('36 km/h');
  expect(distanceText(1500, SPEED_SCALES.kmh)).toBe('1,50 km');
  expect(secondsText(null)).toBe('-');
  nativePhone.tripPoints.mockReturnValueOnce('0,-20,-50,,10,0,4\n');
  expect(readTripPoints('1')).toEqual([{ latitude: -20, longitude: -50, altitude: NaN, speed: 10 }]);
});
