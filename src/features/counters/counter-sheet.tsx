import { useState } from 'react';
import { Alert } from 'react-native';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Row } from '@/shared/ui/row';
import { Sheet } from '@/shared/ui/sheet';
import { EMPTY_FORM, fromForm, toForm } from './counter-form';
import type { Counter } from './settings';

interface Props {
  /** Without one, the sheet makes a new counter. */
  readonly counter: Counter | null;
  readonly onSave: (counter: Counter) => void;
  readonly onDelete: (counter: Counter) => void;
  readonly onClose: () => void;
}

export function CounterSheet({ counter, onSave, onDelete, onClose }: Props) {
  const [form, setForm] = useState(counter ? toForm(counter) : EMPTY_FORM);
  const field = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (value: string) => setForm({ ...form, [name]: value }),
  });
  const askToDelete = (target: Counter): void =>
    Alert.alert(`Apagar "${target.name}"?`, 'Não dá para desfazer.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Apagar', style: 'destructive', onPress: () => onDelete(target) },
    ]);

  return (
    <Sheet title={counter ? 'Editar contador' : 'Novo contador'} onClose={onClose}>
      <Field label="Nome" {...field('name')} />
      <Row>
        <Field label="Valor atual" numeric {...field('value')} />
        <Field label="De quanto em quanto" numeric {...field('step')} />
      </Row>
      <Field label="Meta (0 = sem meta)" numeric {...field('goal')} />
      <Button label="Salvar" kind="primary" onPress={() => onSave(fromForm(form, counter?.id ?? Date.now()))} />
      {counter && (
        <Row>
          <Button label="Zerar" onPress={() => onSave({ ...counter, value: 0 })} />
          <Button label="Apagar" onPress={() => askToDelete(counter)} />
        </Row>
      )}
    </Sheet>
  );
}
