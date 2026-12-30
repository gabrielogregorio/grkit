import { formatNumber, formatReading } from '@/shared/format/format-number';
import { clamp } from '@/shared/math/angles';
import { BigNumber } from '@/shared/ui/big-number';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Row } from '@/shared/ui/row';
import { Sheet } from '@/shared/ui/sheet';
import { StatusText } from '@/shared/ui/status-text';

const LARGEST = 40;

interface Props {
  readonly level: number | null;
  readonly correction: number;
  readonly onChange: (correction: number) => void;
  readonly onClose: () => void;
}

export function signed(correction: number): string {
  return `${correction > 0 ? '+' : ''}${formatNumber(correction)} dB`;
}

export function CorrectionSheet({ level, correction, onChange, onClose }: Props) {
  const change = (value: number): void => onChange(clamp(value, -LARGEST, LARGEST));

  return (
    <Sheet title="Corrigir a leitura" onClose={onClose}>
      <Note>
        Compare com um decibelímetro de verdade, lado a lado e com um som constante. Ajuste até os dois marcarem igual.
        Sem aparelho para comparar, deixe em 0.
      </Note>
      <BigNumber value={formatReading(level)} unit="dBA" />
      <StatusText>{`Correção: ${signed(correction)}`}</StatusText>
      <Row>
        <Button label="− 1" onPress={() => change(correction - 1)} />
        <Button label="+ 1" onPress={() => change(correction + 1)} />
        <Button label="Zerar correção" onPress={() => change(0)} />
      </Row>
      <Button label="Pronto" kind="primary" onPress={onClose} />
    </Sheet>
  );
}
