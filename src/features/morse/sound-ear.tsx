import { formatReading } from '@/shared/format/format-number';
import { TONE_HZ } from '@/shared/morse/channels';
import { MIC_RATE } from '@/shared/sound/microphone';
import { useMicrophone } from '@/shared/sound/use-microphone';
import { useSampled } from '@/shared/ui/use-sampled';
import { ReceptionDisplay } from './reception-display';
import { ToneReceiver } from './tone-receiver';
import { useReception } from './use-reception';

const PITCH_MS = 100;

export function SoundEar({ onlyTone }: { readonly onlyTone: boolean }) {
  const { receiver, reception, view } = useReception(
    (onMessage) => new ToneReceiver(MIC_RATE, onMessage, onlyTone ? TONE_HZ : 0),
  );
  useMicrophone((samples, _source, number) =>
    receiver.block(samples, number).forEach(({ value, time }) => reception.add(value, time)),
  );

  const tone = useSampled(PITCH_MS, () => receiver.tone);

  return (
    <ReceptionDisplay view={view} waiting="Escutando. Aproxime do som." signal={`tom de ${formatReading(tone)} Hz`} />
  );
}
