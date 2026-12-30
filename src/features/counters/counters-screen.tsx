import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { useVolumeKeys } from '@/shared/phone/use-volume-keys';
import { useSetting } from '@/shared/settings/use-setting';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Screen } from '@/shared/ui/screen';
import { count, reachedGoal } from './count';
import { CounterCard } from './counter-card';
import { CounterSheet } from './counter-sheet';
import { countersSetting, type Counter } from './settings';

function feel(reached: boolean): void {
  if (reached) {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } else {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

export function CountersScreen() {
  const [counters, setCounters] = useSetting(countersSetting);
  const [chosen, setChosen] = useState<number | null>(null);
  const selected = counters.find(({ id }) => id === chosen) ?? counters[0];
  const [editing, setEditing] = useState<Counter | 'new' | null>(null);
  const replace = (next: Counter): void =>
    setCounters(counters.map((counter) => (counter.id === next.id ? next : counter)));
  const save = (next: Counter): void => {
    if (editing === 'new') {
      setCounters([...counters, next]);
    } else {
      replace(next);
    }
    setChosen(next.id);
    setEditing(null);
  };
  const add = (counter: Counter, direction: 1 | -1): void => {
    const next = count(counter, direction);
    feel(reachedGoal(counter, next));
    replace(next);
    setChosen(counter.id);
  };
  useVolumeKeys((up) => selected && add(selected, up ? 1 : -1), editing === null);

  return (
    <Screen keepAwake>
      {counters.map((counter) => (
        <CounterCard
          key={counter.id}
          counter={counter}
          onEdit={() => setEditing(counter)}
          selected={counter.id === selected?.id}
          onCount={(direction) => add(counter, direction)}
        />
      ))}
      <Button label="Novo contador" kind="primary" onPress={() => setEditing('new')} />
      <Note>As teclas de volume contam no contador destacado, sem olhar para a tela.</Note>
      {editing && (
        <CounterSheet
          counter={editing === 'new' ? null : editing}
          onSave={save}
          onDelete={({ id }) => {
            setCounters(counters.filter((counter) => counter.id !== id));
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </Screen>
  );
}
