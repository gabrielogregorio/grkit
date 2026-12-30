import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { clamp } from '@/shared/math/angles';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Note } from '@/shared/ui/note';
import { Row } from '@/shared/ui/row';
import { Sheet } from '@/shared/ui/sheet';

const LIMITS = [40, 60, 80, 100, 110, 120];
const HIGHEST = 400;

interface Props {
  readonly unitName: string;
  readonly limit: number;
  readonly onSave: (limit: number) => void;
  readonly onClose: () => void;
}

export function LimitSheet({ unitName, limit, onSave, onClose }: Props) {
  const [typed, setTyped] = useState(limit > 0 ? String(limit) : '');
  const save = (value: number): void => {
    onSave(clamp(Math.round(value || 0), 0, HIGHEST));
    onClose();
  };

  return (
    <Sheet title={`Aviso de velocidade (${unitName})`} onClose={onClose}>
      <Note>Passou do limite, o app apita, inclusive com a viagem gravando em segundo plano.</Note>
      <Field label="Limite" hint="sem limite" numeric value={typed} onChange={setTyped} />
      <View style={styles.limits}>
        {LIMITS.map((value) => (
          <View key={value} style={styles.limit}>
            <Button label={String(value)} onPress={() => save(value)} />
          </View>
        ))}
      </View>
      <Row>
        <Button label="Sem limite" onPress={() => save(0)} />
        <Button label="Salvar" kind="primary" onPress={() => save(Number(typed))} />
      </Row>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  limit: { flexBasis: '30%', flexGrow: 1 },
  limits: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
