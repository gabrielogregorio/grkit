import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BigNumber } from '@/shared/ui/big-number';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Note } from '@/shared/ui/note';
import { Screen } from '@/shared/ui/screen';
import { toast } from '@/shared/ui/toast';
import { useSampled } from '@/shared/ui/use-sampled';
import { Keypad } from './keypad';
import { MINUTE } from './timer';
import { TimerCard } from './timer-card';
import { typeDigit, typedDuration, typedText } from './typed-time';
import { useTimers } from './use-timers';

const PRESETS = [1, 3, 5, 10, 15, 25, 30, 60];
const TICK_MS = 200;

export function TimerScreen() {
  const { timers, start, change, remove } = useTimers();
  const [digits, setDigits] = useState('');
  const [label, setLabel] = useState('');
  const now = useSampled(TICK_MS, () => Date.now());
  const begin = (duration: number): void => {
    if (duration <= 0) {
      toast('Digite o tempo primeiro.');

      return;
    }
    void start(duration, label);
    setDigits('');
    setLabel('');
  };

  return (
    <Screen keepAwake>
      {timers.map((timer) => (
        <TimerCard
          key={timer.id}
          timer={timer}
          now={now}
          onChange={(next) => change(timer, next)}
          onRemove={() => remove(timer)}
        />
      ))}
      <BigNumber value={typedText(digits)} />
      <View style={styles.presets}>
        {PRESETS.map((minutes) => (
          <View key={minutes} style={styles.preset}>
            <Button label={minutes === 60 ? '1 h' : `${minutes} min`} onPress={() => begin(minutes * MINUTE)} />
          </View>
        ))}
      </View>
      <Keypad onPress={(key) => setDigits(typeDigit(digits, key))} />
      <Field label="Nome (opcional)" hint="arroz, roupa..." value={label} onChange={setLabel} />
      <Button label="Iniciar" kind="primary" onPress={() => begin(typedDuration(digits))} />
      <Note>Pode ter vários ao mesmo tempo. Toca como alarme mesmo com o app fechado e a tela apagada.</Note>
    </Screen>
  );
}

const styles = StyleSheet.create({
  preset: { flexBasis: '22%', flexGrow: 1 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
