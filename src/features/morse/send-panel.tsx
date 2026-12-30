import { Keyboard } from 'react-native';
import { ChannelSwitches } from '@/shared/morse/channel-switches';
import type { encode } from '@/shared/morse/encode';
import type { MorseSender, Sending } from '@/shared/morse/morse-sender';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Note } from '@/shared/ui/note';
import { Section } from '@/shared/ui/section';
import { Slider } from '@/shared/ui/slider';
import { SwitchRow } from '@/shared/ui/switch-row';
import { toast } from '@/shared/ui/toast';
import { HandKey } from './hand-key';
import { sendingFacts } from './sending-facts';
import type { MorseOptions } from './settings';
import { SignStrip } from './sign-strip';

const [FASTEST, SLOWEST] = [80, 800];

interface Props {
  readonly coded: ReturnType<typeof encode>;
  readonly options: MorseOptions;
  readonly sender: MorseSender;
  readonly sending: Sending;
  readonly onChange: (options: MorseOptions) => void;
}

export function SendPanel({ coded, options, sender, sending, onChange }: Props) {
  const change = (changes: Partial<MorseOptions>): void => {
    sender.stop();
    onChange({ ...options, ...changes });
  };
  const send = (): void => {
    Keyboard.dismiss();
    if (sending.playing) {
      sender.stop();
    } else if (coded.words.length === 0) {
      toast('Escreva algo para enviar.');
    } else {
      sender.start({ words: coded.words, unit: options.unit, channels: options, repeat: options.repeat });
    }
  };

  return (
    <>
      <Section>Enviar</Section>
      <Field
        label="Texto para enviar"
        lines={2}
        maximumLength={500}
        value={options.text}
        onChange={(text) => change({ text })}
      />
      <SignStrip words={coded.words} current={sending.letter} />
      <Slider
        label="Duração do ponto"
        shown={`${options.unit} ms`}
        value={options.unit}
        minimum={FASTEST}
        maximum={SLOWEST}
        step={10}
        onChange={(unit) => change({ unit })}
      />
      <Note>{sendingFacts(coded, options.unit)}</Note>
      <ChannelSwitches channels={options} onChange={(channel, on) => change({ [channel]: on })} />
      <SwitchRow label="Repetir" on={options.repeat} onChange={(repeat) => change({ repeat })} />
      <Button
        label={sending.playing ? 'Parar' : 'Enviar'}
        kind={sending.playing ? 'plain' : 'primary'}
        onPress={send}
      />
      <HandKey sender={sender} channels={options} />
    </>
  );
}
