import { useState } from 'react';
import { TONE_HZ } from '@/shared/morse/channels';
import { useSetting } from '@/shared/settings/use-setting';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Section } from '@/shared/ui/section';
import { Segmented } from '@/shared/ui/segmented';
import { LightEar } from './light-ear';
import { MessageList } from './message-list';
import { MessagesSheet } from './messages-sheet';
import { morseLogSetting } from './settings';
import { SoundEar } from './sound-ear';
import { VibrationEar } from './vibration-ear';

const SOURCES = [
  ['off', 'Parado'],
  ['light', 'Câmera'],
  ['sound', 'Som'],
  ['vibration', 'Vibração'],
] as const;
const PITCHES = [
  ['any', 'Qualquer tom'],
  ['own', `Só o tom do GRKit (${TONE_HZ} Hz)`],
] as const;
const LATEST = 3;

interface Props {
  readonly onlyTone: boolean;
  readonly onOnlyTone: (only: boolean) => void;
}

export function ReceivePanel({ onlyTone, onOnlyTone }: Props) {
  const [source, setSource] = useState<(typeof SOURCES)[number][0]>('off');
  const [messages] = useSetting(morseLogSetting);
  const [open, setOpen] = useState(false);

  return (
    <>
      <Section>Receber por</Section>
      <Segmented options={SOURCES} value={source} onChange={setSource} />
      {source === 'light' && <LightEar />}
      {source === 'vibration' && <VibrationEar />}
      {source === 'sound' && (
        <>
          <Segmented
            options={PITCHES}
            value={onlyTone ? 'own' : 'any'}
            onChange={(pitch) => onOnlyTone(pitch === 'own')}
          />
          <SoundEar key={String(onlyTone)} onlyTone={onlyTone} />
        </>
      )}
      <MessageList messages={messages.slice(0, LATEST)} />
      <Button label="Mensagens" onPress={() => setOpen(true)} />
      <Note>
        Dá para enviar e receber ao mesmo tempo. A velocidade de quem envia é descoberta sozinha: as primeiras letras
        podem mudar enquanto ele aprende. Apoie o celular e deixe a luz parada na imagem. A câmera também lê a tela de
        outro celular piscando.
      </Note>
      <Note>
        A câmera vê até uns 30 quadros por segundo, então o ponto precisa durar pelo menos 100 ms. Com a câmera de trás,
        o reflexo do seu próprio flash também é lido: para conversar, use a frontal. Luz piscando pode causar crise em
        quem tem epilepsia fotossensível.
      </Note>
      {open && <MessagesSheet onClose={() => setOpen(false)} />}
    </>
  );
}
