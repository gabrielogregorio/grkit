import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import { useSetting } from '@/shared/settings/use-setting';
import { useMicrophone } from '@/shared/sound/use-microphone';
import { useTheme } from '@/shared/theme/use-theme';
import { Note } from '@/shared/ui/note';
import { Segmented } from '@/shared/ui/segmented';
import { useSampled } from '@/shared/ui/use-sampled';
import { drawTuner } from './draw-tuner';
import { tuningSetting } from './settings';
import { Tuner } from './tuner';

const REFERENCES = [
  ['440', 'Lá 440 (padrão)'],
  ['432', 'Lá 432'],
  ['415', 'Lá 415'],
] as const;
const FRAME_MS = 40;

export function TunerView() {
  const { palette } = useTheme();
  const [tuner] = useState(() => new Tuner());
  const [reference, setReference] = useSetting(tuningSetting);
  useMicrophone((samples) => tuner.hear(samples));
  const { heard, cents } = useSampled(FRAME_MS, () => tuner.view(Number(reference)));

  return (
    <>
      <Drawing
        label={heard ? `${heard.note.name} ${heard.note.octave}` : 'Toque uma nota'}
        style={styles.dial}
        draw={(pen, size) => drawTuner(pen, size, heard, cents, palette)}
      />
      <Note>Referência de afinação</Note>
      <Segmented options={REFERENCES} value={reference} onChange={setReference} />
      <Note>Toque uma nota por vez, perto do microfone (borda de baixo). Vai de 65 Hz a 2500 Hz.</Note>
    </>
  );
}

const styles = StyleSheet.create({ dial: { aspectRatio: 1, width: '100%' } });
