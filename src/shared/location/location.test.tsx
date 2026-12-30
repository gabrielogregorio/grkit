import { fireEvent, render, screen } from '@testing-library/react-native';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { near } from '@test/near';
import { answerPermissions } from '@test/permissions';
import { turnBetween } from '@/shared/math/angles';
import { GpsState } from '@/shared/phone/answers';
import { describeGps } from './describe-gps';
import { GpsStatus } from './gps-status';
import { currentSpeed } from './speed';
import { sunPosition } from './sun-position';
import { useGps } from './use-gps';

const FIX = { latitude: -20, longitude: -50, time: 0, ageMs: 100 };
const stateOf = (changes: object) => GpsState.parse({ permission: true, enabled: true, ...changes });

test('says each step of the search', () => {
  const titles = [
    { permission: false },
    { enabled: false },
    { fix: FIX },
    { fix: { ...FIX, accuracy: 5 } },
    { fix: { ...FIX, accuracy: 60 } },
    { fix: { ...FIX, ageMs: 9000 } },
    { satellitesVisible: 0 },
    { satellitesVisible: 6, satellitesStrong: 2 },
    { satellitesVisible: 9, satellitesStrong: 7 },
  ].map((changes) => describeGps(stateOf(changes), 50).title);
  expect(titles).toEqual([
    'Falta permitir a localização',
    'A localização do celular está desligada',
    'Posição encontrada',
    'Posição encontrada, precisão ótima',
    'Posição encontrada, precisão fraca',
    'Sinal perdido há 9 s',
    'Procurando satélites',
    'Captando satélites',
    'Quase lá, calculando a posição',
  ]);
  expect(describeGps(stateOf({}), 50).detail).toContain('Dentro de casa');
});

test('an old or missing fix never shows as a speed', () => {
  expect(currentSpeed(null)).toBeNull();
  expect(currentSpeed({ ageMs: 4001, speed: 20 })).toBeNull();
  expect(currentSpeed({ ageMs: 100, speed: null })).toBeNull();
  expect(currentSpeed({ ageMs: 100, speed: 0.3 })).toBe(0);
  expect(currentSpeed({ ageMs: 100, speed: 20 })).toBe(20);
});

test('the sun is in the north at noon in June and rises in the east', () => {
  const place = { latitude: -20.6, longitude: -50.1 };
  const noon = sunPosition(Date.parse('2026-06-21T15:22:00Z'), place);
  near(turnBetween(0, noon.azimuth), 0, 2);
  near(noon.altitude, 90 - 20.6 - 23.44, 0.3);
  near(sunPosition(Date.parse('2026-03-20T10:00:00Z'), place).azimuth, 90, 8);
});

function Probe() {
  return <GpsStatus gps={useGps()} hideWhenFixed />;
}

describe('the card', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => {
    jest.useRealTimers();
    fakePhone.reset();
  });

  test('asks for the permission, turns the GPS on and leaves with the position', async () => {
    answerPermissions(false);
    fakePhone.answer({ gps: { permission: false } });
    const { unmount } = await render(<Probe />);
    await fireEvent.press(screen.getByText('Permitir'));
    await advance(10);
    expect(nativePhone.openSettings).toHaveBeenCalledWith('app');
    answerPermissions(true);
    await fireEvent.press(screen.getByText('Permitir'));
    await advance(10);
    expect(nativePhone.gpsWanted).toHaveBeenCalledWith(true);
    fakePhone.answer({ gps: { permission: true, enabled: false } });
    await advance(600);
    await fireEvent.press(screen.getByText('Ligar localização'));
    expect(nativePhone.openSettings).toHaveBeenCalledWith('location');
    fakePhone.answer({ gps: { permission: true, enabled: true } });
    await advance(3000);
    expect(screen.getByText(/Buscando há [23] s/)).toBeOnTheScreen();
    fakePhone.answer({ gps: { permission: true, enabled: true, fix: FIX } });
    await advance(600);
    expect(screen.queryByText(/Posição/)).toBeNull();
    await unmount();
    expect(nativePhone.gpsWanted).toHaveBeenLastCalledWith(false);
  });
});
