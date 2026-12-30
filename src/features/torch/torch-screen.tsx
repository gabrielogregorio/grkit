import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BlinkingScreen } from '@/shared/morse/blinking-screen';
import { ChannelSwitches } from '@/shared/morse/channel-switches';
import { useSetting } from '@/shared/settings/use-setting';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { FullScreen } from '@/shared/ui/full-screen';
import { Note } from '@/shared/ui/note';
import { Row } from '@/shared/ui/row';
import { Screen } from '@/shared/ui/screen';
import { Section } from '@/shared/ui/section';
import { Segmented } from '@/shared/ui/segmented';
import { Slider } from '@/shared/ui/slider';
import { sosChannelsSetting } from './settings';
import { SOS, useTorch, type TorchMode } from './use-torch';

const MODES = [
  ['steady', 'Contínua'],
  ['sos', 'SOS'],
  ['blink', 'Piscar'],
] as const;
const SCREEN_LIGHTS = [
  { label: 'Branca', color: '#FFFFFF' },
  { label: 'Quente', color: '#FFB46B' },
  { label: 'Vermelha', color: '#FF0000' },
];
const FASTEST_BLINK = 12;

export function TorchScreen() {
  const { palette } = useTheme();
  const [mode, setMode] = useState<TorchMode>('steady');
  const [rate, setRate] = useState(4);
  const [channels, setChannels] = useSetting(sosChannelsSetting);
  const [screenColor, setScreenColor] = useState<string | null>(null);
  const { on, turnOn, turnOff, sending } = useTorch(mode, rate, channels);
  if (screenColor !== null) {
    const leave = (): void => setScreenColor(null);

    return (
      <FullScreen color={screenColor} brightness={1} onClose={leave}>
        <View style={styles.leave}>
          <Button label="Sair" onPress={leave} />
        </View>
      </FullScreen>
    );
  }

  return (
    <>
      <Screen keepAwake>
        <Segmented
          options={MODES}
          value={mode}
          onChange={(next) => {
            setMode(next);
            if (on) {
              turnOn(next);
            }
          }}
        />
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Lanterna"
          accessibilityState={{ checked: on }}
          onPress={() => {
            if (on) {
              turnOff();
            } else {
              turnOn(mode);
            }
          }}
          style={[
            styles.power,
            { backgroundColor: on ? palette.accent : palette.panel, borderColor: on ? palette.accent : palette.line },
          ]}
        >
          <Text style={[styles.powerLabel, { color: on ? palette.onAccent : palette.ink }]}>
            {on ? 'Desligar' : 'Ligar'}
          </Text>
        </Pressable>
        {mode === 'blink' && (
          <>
            <Slider
              label="Velocidade"
              shown={`${rate} piscadas por segundo`}
              value={rate}
              minimum={1}
              maximum={FASTEST_BLINK}
              onChange={setRate}
            />
            <Note>Luz piscando pode causar crise em quem tem epilepsia fotossensível.</Note>
          </>
        )}
        {mode === 'sos' && (
          <>
            <Note>Enviar o SOS por</Note>
            <ChannelSwitches
              channels={channels}
              onChange={(channel, wanted) => {
                turnOff();
                setChannels({ ...channels, [channel]: wanted });
              }}
            />
          </>
        )}
        <Section>Usar a tela como luz</Section>
        <Row>
          {SCREEN_LIGHTS.map(({ label, color }) => (
            <Button
              key={color}
              label={label}
              onPress={() => {
                turnOff();
                setScreenColor(color);
              }}
            />
          ))}
        </Row>
        <Note>A vermelha atrapalha menos a visão noturna: boa para usar com telescópio.</Note>
      </Screen>
      <BlinkingScreen sending={sending} words={SOS} onStop={turnOff} />
    </>
  );
}

const styles = StyleSheet.create({
  leave: { bottom: 32, left: 32, position: 'absolute', right: 32 },
  power: {
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: 100,
    borderWidth: 1,
    height: 200,
    justifyContent: 'center',
    marginVertical: 20,
    width: 200,
  },
  powerLabel: { fontSize: 24, fontWeight: '500' },
});
