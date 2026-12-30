import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import type { Pen, Size } from '@/shared/drawing/pen';
import type { Palette } from '@/shared/theme/palette';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Row } from '@/shared/ui/row';
import { Sheet } from '@/shared/ui/sheet';
import { Slider } from '@/shared/ui/slider';
import { pointsPerMillimeter } from './screen-density';

const CARD_WIDTH_MM = 53.98;

interface Props {
  readonly scale: number;
  readonly onSave: (scale: number) => void;
  readonly onClose: () => void;
}

function drawCard(pen: Pen, { width: page, height }: Size, width: number, palette: Palette): void {
  const left = (page - width) / 2;
  pen.box({ x: left, y: 0, width, height }, { fill: palette.panel });
  [left, left + width].forEach((x) => pen.line({ x, y: 0 }, { x, y: height }, palette.accent, 1.5));
  pen.text('cartão em pé aqui', { x: page / 2, y: height / 2 }, { size: 16, color: palette.mute });
}

export function CalibrationSheet({ scale, onSave, onClose }: Props) {
  const { palette } = useTheme();
  const [wanted, setWanted] = useState(scale);
  const width = CARD_WIDTH_MM * pointsPerMillimeter() * wanted;

  return (
    <Sheet title="Calibrar a régua" onClose={onClose}>
      <Note>
        Encoste um cartão de banco ou RG novo em pé na tela e ajuste até as linhas baterem com as laterais dele.
      </Note>
      <Drawing
        label="Contorno do cartão"
        style={styles.card}
        draw={(pen, size) => drawCard(pen, size, width, palette)}
      />
      <Slider label="Ajuste da escala" value={wanted} minimum={0.85} maximum={1.15} step={0.001} onChange={setWanted} />
      <Row>
        <Button label="Padrão" onPress={() => setWanted(1)} />
        <Button label="Salvar" kind="primary" onPress={() => onSave(wanted)} />
      </Row>
    </Sheet>
  );
}

const styles = StyleSheet.create({ card: { height: 340, width: '100%' } });
