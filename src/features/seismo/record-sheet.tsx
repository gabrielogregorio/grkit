import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import { pictureOf } from '@/shared/drawing/picture-of';
import { formatNumber } from '@/shared/format/format-number';
import { GRAVITY } from '@/shared/math/gravity';
import { nativePhone } from '@/shared/phone/native-phone';
import { saveText } from '@/shared/phone/save-text';
import { Button } from '@/shared/ui/button';
import { confirm } from '@/shared/ui/confirm';
import { Readouts } from '@/shared/ui/readouts';
import { Row } from '@/shared/ui/row';
import { Sheet } from '@/shared/ui/sheet';
import { toast } from '@/shared/ui/toast';
import { shortDate, stamp } from './dates';
import { drawRecord } from './draw-record';
import { intensity } from './intensity';
import { quakeStore } from './quake-store';
import { samplesCsv } from './samples-text';
import { BEFORE_SECONDS } from './seismograph';
import type { Quake } from './settings';

const PICTURE = { width: 1600, height: 900 };

interface Props {
  readonly quake: Quake;
  readonly onClose: () => void;
}

export function RecordSheet({ quake, onClose }: Props) {
  const { id, peak, duration, frequency, simulated } = quake;
  const [samples] = useState(() => quakeStore.samples(id));
  const { roman, name } = intensity(peak);
  const file = `grkit-sismografo-${stamp(id)}`;
  const savePicture = async (): Promise<void> => {
    const picture = pictureOf(PICTURE, (pen, size) => drawRecord(pen, size, quake, samples));
    const saved = picture !== null && (await nativePhone.savePicture(`${file}.png`, picture));
    toast(saved ? 'Salvo em Downloads/GRKit' : 'Não consegui salvar a imagem.');
  };

  return (
    <Sheet title={`${simulated ? 'Simulação' : 'Tremor'} de ${shortDate(id)}`} onClose={onClose}>
      <Drawing
        label="Registro do tremor nos três eixos"
        style={styles.record}
        draw={(pen, size) => drawRecord(pen, size, quake, samples)}
      />
      <Readouts
        values={[
          ['Pico', `${formatNumber(peak, 3)} m/s² (${formatNumber(peak / GRAVITY, 3)} g)`],
          ['Intensidade', `${roman}, ${name}`],
          ['Duração', `${formatNumber(duration, 1)} s`],
          ['Frequência', `${formatNumber(frequency, 1)} Hz`],
        ]}
      />
      <Row>
        <Button label="Baixar imagem" kind="primary" onPress={() => void savePicture()} />
        <Button
          label="Baixar CSV"
          onPress={() => void saveText(`${file}.csv`, 'text/csv', samplesCsv(samples, id / 1000 - BEFORE_SECONDS))}
        />
      </Row>
      <Row>
        <Button
          label="Apagar"
          onPress={() =>
            confirm({ title: 'Apagar este registro?', message: 'Não dá para desfazer.', action: 'Apagar' }, () => {
              quakeStore.remove(id);
              onClose();
            })
          }
        />
        <Button label="Fechar" onPress={onClose} />
      </Row>
    </Sheet>
  );
}

const styles = StyleSheet.create({ record: { borderRadius: 10, height: 280, overflow: 'hidden', width: '100%' } });
