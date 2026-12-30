import { useState } from 'react';
import { formatNumber } from '@/shared/format/format-number';
import { powerSpectrum } from '@/shared/math/power-spectrum';
import { nativePhone, type Channel } from '@/shared/phone/native-phone';
import { MIC_RATE } from '@/shared/sound/microphone';
import { relativeLevel } from '@/shared/sound/relative-level';
import { useMicrophone } from '@/shared/sound/use-microphone';
import { useSampled } from '@/shared/ui/use-sampled';
import { AskSheet } from './ask-sheet';
import type { CheckProps } from './check';
import { ValueRange } from './value-range';
import { WatchSheet } from './watch-sheet';

/** How much louder than the silence a voice or a clap is, in dB. */
const LOUDER = 25;
const FRAME_MS = 100;

const tone =
  (channel: Channel, earpiece = false) =>
  (): void =>
    nativePhone.playTone(600, 600, 1200, channel, earpiece);
const stopTone = (): void => nativePhone.stopTone();

export function SpeakerTest(props: CheckProps) {
  return (
    <AskSheet
      title="Alto-falantes"
      question="Aumente o volume de mídia. Cada lado deve soar limpo, sem chiado. A varredura vai de 50 Hz a 15 kHz."
      actions={[
        { label: 'Esquerdo', act: tone('left') },
        { label: 'Direito', act: tone('right') },
        { label: 'Varredura', act: () => nativePhone.playTone(50, 15000, 8000, 'both', false) },
      ]}
      stop={stopTone}
      {...props}
    />
  );
}

export function EarpieceTest(props: CheckProps) {
  return (
    <AskSheet
      title="Alto-falante de ligação"
      question="Leve o celular ao ouvido. O tom é baixo, como numa ligação."
      actions={[{ label: 'Tocar', act: tone('both', true) }]}
      stop={stopTone}
      {...props}
    />
  );
}

export function MicrophoneTest(props: CheckProps) {
  const [range] = useState(() => new ValueRange());
  useMicrophone((samples) => range.add(relativeLevel(powerSpectrum(samples), MIC_RATE)));
  const { low, high, latest } = useSampled(FRAME_MS, () => range.view());

  return (
    <WatchSheet
      title="Microfone"
      instruction="Fique um segundo em silêncio e depois fale alto ou bata palma."
      reading={latest === null ? '...' : `${formatNumber(latest)} dBFS`}
      passed={high > low + LOUDER ? `variou ${formatNumber(high - low)} dB` : null}
      {...props}
    />
  );
}
