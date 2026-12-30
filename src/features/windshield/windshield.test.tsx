import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { near } from '@test/near';
import { answerPermissions } from '@test/permissions';
import { SPEED_SCALES, speedLimitSetting } from '@/shared/location/speed';
import { GpsState } from '@/shared/phone/answers';
import { toast } from '@/shared/ui/toast';
import { brightnessFor, wantedBrightness } from './brightness';
import { detailsOf } from './details-of';
import { windshieldSetting } from './settings';
import { WindshieldScreen } from './windshield-screen';

const FIX = { latitude: -20, longitude: -50, speed: 20, bearing: 90, time: 0, ageMs: 100 };
const LIGHT = 5;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  windshieldSetting.reset();
  speedLimitSetting.reset();
  answerPermissions(true);
});
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

test('brightness goes from night to day and stays in range', () => {
  near(brightnessFor(0), 0.25, 1e-9);
  near(brightnessFor(100000), 1, 1e-9);
  expect(brightnessFor(20)).toBeLessThan(brightnessFor(200));
  expect(wantedBrightness('night', 5000)).toBe(0.25);
  expect(wantedBrightness('max', 0)).toBe(1);
  expect(wantedBrightness('auto', null)).toBe(1);
});

test('the small line tells what matters', () => {
  const extras = { details: true, hot: false, now: new Date(2026, 0, 1, 9, 5), scale: SPEED_SCALES.kmh };
  const trip = {
    id: '1',
    distance: 12345,
    elapsedMs: 0,
    movingMs: 0,
    maxSpeed: 0,
    averageSpeed: 0,
    ascent: 0,
    descent: 0,
  };
  const state = GpsState.parse({ permission: true, enabled: true, fix: FIX, trip });
  expect(detailsOf(state, extras)).toEqual(['L', '09:05', '12,3 km']);
  expect(detailsOf({ ...state, fix: null }, { ...extras, hot: true })).toEqual(['sem sinal de GPS', 'celular quente']);
  expect(detailsOf({ ...state, fix: null, enabled: false }, extras)).toEqual(['localização desligada']);
  expect(detailsOf(state, { ...extras, details: false })).toEqual([]);
});

test('drives with the picture mirrored, the bars hidden and the light of the road', async () => {
  speedLimitSetting.write(60);
  fakePhone.answer({ gps: { permission: true, enabled: true, fix: FIX } });
  await render(<WindshieldScreen />);
  await fireEvent.press(screen.getByText('Começar'));
  await advance(10);
  expect(nativePhone.window).toHaveBeenLastCalledWith('landscape-locked', true);
  expect(screen.getByText('72')).toBeOnTheScreen();
  fakePhone.read(LIGHT, [0], 1);
  await advance(100);
  await advance(30000);
  expect(nativePhone.brightness).toHaveBeenLastCalledWith(expect.closeTo(0.26, 1));
  expect(screen.queryByText('Espelhar')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Mostrar controles'));
  await fireEvent.press(screen.getByText('Espelhar'));
  await fireEvent.press(screen.getByText('Girar'));
  expect(windshieldSetting.read()).toMatchObject({ mirrored: false, turned: true });
  await fireEvent.press(screen.getByText('Sair'));
  expect(nativePhone.window).toHaveBeenLastCalledWith('portrait', false);
  expect(nativePhone.brightness).toHaveBeenLastCalledWith(-1);
});

test('keeps the options and leads to the speedometer', async () => {
  const push = jest.spyOn(router, 'push').mockImplementation();
  await render(<WindshieldScreen />);
  await fireEvent.press(screen.getByText('Âmbar'));
  await fireEvent.press(screen.getByText('Noite'));
  await fireEvent.press(screen.getByText('Mostrar direção, hora e km'));
  expect(windshieldSetting.read()).toMatchObject({ color: 'amber', light: 'night', details: false });
  await fireEvent.press(screen.getByText('Mudar limite e unidade'));
  expect(push).toHaveBeenCalledWith('/speed');
});

test('does not start without the location', async () => {
  answerPermissions(false);
  await render(<WindshieldScreen />);
  await fireEvent.press(screen.getByText('Começar'));
  await advance(10);
  expect(toast).toHaveBeenCalledWith('Sem localização não dá para medir velocidade.');
});
