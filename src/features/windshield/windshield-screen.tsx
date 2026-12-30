import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { GpsStatus } from '@/shared/location/gps-status';
import { currentSpeed } from '@/shared/location/speed';
import { useGps } from '@/shared/location/use-gps';
import { useSpeedScale } from '@/shared/location/use-speed-scale';
import { phone } from '@/shared/phone/phone';
import { useSetting } from '@/shared/settings/use-setting';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Screen } from '@/shared/ui/screen';
import { Segmented } from '@/shared/ui/segmented';
import { SwitchRow } from '@/shared/ui/switch-row';
import { toast } from '@/shared/ui/toast';
import { useSampled } from '@/shared/ui/use-sampled';
import { detailsOf } from './details-of';
import { DriveView } from './drive-view';
import { Readout } from './readout';
import { windshieldSetting } from './settings';
import { useScreenLight } from './use-screen-light';

const COLOR_NAMES = [
  ['green', 'Verde'],
  ['cyan', 'Ciano'],
  ['amber', 'Âmbar'],
  ['white', 'Branco'],
  ['red', 'Vermelho'],
] as const;
const LIGHTS = [
  ['auto', 'Automático'],
  ['max', 'Máximo'],
  ['night', 'Noite'],
] as const;
const HOT_CELSIUS = 43;
const HEAT_MS = 15000;

export function WindshieldScreen() {
  const { width, height } = useWindowDimensions();
  const gps = useGps();
  const { scale, limit } = useSpeedScale();
  const [options, setOptions] = useSetting(windshieldSetting);
  const [driving, setDriving] = useState(false);
  const brightness = useScreenLight(options.light);
  const hot = useSampled(HEAT_MS, () => (phone.battery().temperature ?? 0) >= HOT_CELSIUS);
  const speed = currentSpeed(gps.state.fix);
  const readout = (size: number) => (
    <Readout
      speed={speed === null ? null : speed * scale.factor}
      limit={limit}
      unitName={scale.name}
      color={options.color}
      details={detailsOf(gps.state, { details: options.details, hot, now: new Date(), scale })}
      size={size}
    />
  );
  const start = async (): Promise<void> => {
    if (await gps.ask()) {
      setDriving(true);
    } else {
      toast('Sem localização não dá para medir velocidade.');
    }
  };
  if (driving) {
    return (
      <DriveView options={options} onChange={setOptions} brightness={brightness} onClose={() => setDriving(false)}>
        {readout(Math.min(width, height) * 0.62)}
      </DriveView>
    );
  }

  return (
    <Screen keepAwake>
      <GpsStatus gps={gps} hideWhenFixed />
      <View style={styles.preview}>{readout(110)}</View>
      <Button label="Começar" kind="primary" onPress={() => void start()} />
      <Segmented options={COLOR_NAMES} value={options.color} onChange={(color) => setOptions({ ...options, color })} />
      <Note>Brilho da tela</Note>
      <Segmented options={LIGHTS} value={options.light} onChange={(light) => setOptions({ ...options, light })} />
      <SwitchRow
        label="Mostrar direção, hora e km"
        on={options.details}
        onChange={(details) => setOptions({ ...options, details })}
      />
      <Button label="Mudar limite e unidade" onPress={() => router.push('/speed')} />
      <Note>
        Com o carro parado, deite o celular no painel, tela para cima, encostado no vidro, sobre algo que não
        escorregue. Se o número sair de cabeça para baixo, toque na tela e use Girar. Se sair ao contrário, use
        Espelhar.
      </Note>
      <Note>
        De noite reflete bem no vidro puro. Com sol forte some: uma película HUD no vidro ajuda e também tira a imagem
        dupla. Não deixe o celular no painel ao sol, ele esquenta e baixa o brilho sozinho.
      </Note>
    </Screen>
  );
}

const styles = StyleSheet.create({ preview: { borderRadius: 12, height: 200, overflow: 'hidden' } });
