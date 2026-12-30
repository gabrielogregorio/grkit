import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking, Share } from 'react-native';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { answerPermissions } from '@test/permissions';
import { layoutEvent, touchEvent } from '@test/touch';
import { lastPlaceSetting } from '@/shared/location/last-place';
import { toast } from '@/shared/ui/toast';
import { MapScreen } from './map-screen';

const FIX = { latitude: -20, longitude: -50, accuracy: 5, time: 0, ageMs: 100 };

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  lastPlaceSetting.reset();
  answerPermissions(true);
});
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

async function open() {
  await render(<MapScreen />);
  await fireEvent(screen.getByTestId('street-map'), 'layout', layoutEvent(400, 600));
}

test('a tap drops the pin, which is kept for the compass', async () => {
  await open();
  await fireEvent.press(screen.getByText('Copiar'));
  expect(toast).toHaveBeenLastCalledWith('Escolha um ponto primeiro.');
  const map = screen.getByTestId('street-map');
  await fireEvent(map, 'responderGrant', touchEvent({ x: 200, y: 300 }));
  await fireEvent(map, 'responderRelease', touchEvent({ x: 200, y: 300 }));
  await fireEvent.press(screen.getByText('Usar este ponto'));
  const kept = lastPlaceSetting.read();
  expect(kept?.source).toBe('map');
  expect(kept?.latitude).toBeCloseTo(-15);
  await fireEvent.press(screen.getByText('Tirar ponto'));
  expect(screen.getByText(/Sem posição ainda/)).toBeOnTheScreen();
});

test('dragging moves the map without dropping a pin', async () => {
  await open();
  const map = screen.getByTestId('street-map');
  await fireEvent(map, 'responderGrant', touchEvent({ x: 200, y: 300 }));
  await fireEvent(map, 'responderMove', touchEvent({ x: 260, y: 300 }));
  await fireEvent(map, 'responderMove', touchEvent({ x: 260, y: 300 }, { x: 300, y: 300 }));
  await fireEvent(map, 'responderMove', touchEvent({ x: 200, y: 300 }, { x: 360, y: 300 }));
  await fireEvent(map, 'responderRelease', touchEvent({ x: 200, y: 300 }));
  expect(screen.queryByText('Usar este ponto')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Aproximar'));
  await fireEvent.press(screen.getByLabelText('Afastar'));
  await fireEvent.press(screen.getByLabelText('Onde estou'));
  expect(toast).toHaveBeenLastCalledWith(expect.stringContaining('Ainda sem posição'));
});

test('uses the GPS, copies, shares and navigates', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  const openUrl = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('none'));
  fakePhone.answer({ gps: { permission: true, enabled: true, fix: FIX } });
  await open();
  await fireEvent.press(screen.getByText('Usar minha posição'));
  expect(lastPlaceSetting.read()).toMatchObject({ latitude: -20, source: 'gps' });
  await fireEvent.press(screen.getByText('Copiar'));
  expect(nativePhone.copy).toHaveBeenCalledWith('-20.000000,-50.000000');
  await fireEvent.press(screen.getByText('Compartilhar'));
  expect(JSON.stringify(share.mock.calls)).toContain('mlat=-20.000000');
  await fireEvent.press(screen.getByText('Navegar'));
  await advance(1);
  expect(openUrl).toHaveBeenCalledWith('geo:-20.000000,-50.000000?q=-20.000000,-50.000000');
  expect(toast).toHaveBeenLastCalledWith('Nenhum app de mapas no celular.');
});

test('searches by name and by coordinates', async () => {
  await open();
  const field = screen.getByLabelText('Cidade ou coordenadas');
  await fireEvent.changeText(field, '-10.5, -40.5');
  await fireEvent(field, 'endEditing');
  expect(screen.getByText(/^-10.50000, -40.50000/)).toBeOnTheScreen();
  await fireEvent.changeText(field, 'Santa Rita');
  await fireEvent.press(screen.getByText('Buscar'));
  await advance(1);
  expect(toast).toHaveBeenLastCalledWith(expect.stringContaining('Não achei'));
  const places = [
    { name: 'Santa Rita, PB', latitude: -7, longitude: -35 },
    { name: 'Santa Rita, MA', latitude: -3, longitude: -44 },
  ];
  nativePhone.findPlaces.mockResolvedValueOnce(JSON.stringify(places));
  await fireEvent.press(screen.getByText('Buscar'));
  await advance(1);
  await fireEvent.press(screen.getByText('Santa Rita, MA'));
  expect(screen.getByText(/^-3.00000, -44.00000/)).toBeOnTheScreen();
  nativePhone.findPlaces.mockResolvedValueOnce(JSON.stringify(places.slice(0, 1)));
  await fireEvent.press(screen.getByText('Buscar'));
  await advance(1);
  expect(screen.getByText(/^-7.00000, -35.00000/)).toBeOnTheScreen();
});

test('says so when the pictures do not come and tries again', async () => {
  await open();
  const firstTile = () => screen.getAllByTestId('map-tile').slice(0, 1);
  for (const tile of firstTile()) {
    await fireEvent(tile, 'error');
  }
  expect(screen.getByText(/O mapa não carregou/)).toBeOnTheScreen();
  await advance(6100);
  for (const tile of firstTile()) {
    await fireEvent(tile, 'load');
  }
  expect(screen.queryByText(/O mapa não carregou/)).toBeNull();
});
