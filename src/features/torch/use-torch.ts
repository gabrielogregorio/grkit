import { useEffect, useState } from 'react';
import type { Channels } from '@/shared/morse/channels';
import { encode } from '@/shared/morse/encode';
import { useMorseSender } from '@/shared/morse/use-morse-sender';
import { nativePhone } from '@/shared/phone/native-phone';
import { useAppActive } from '@/shared/phone/use-app-active';
import { toast } from '@/shared/ui/toast';

export type TorchMode = 'steady' | 'sos' | 'blink';

export const SOS = encode('SOS').words;
const DOT_MS = 200;

export function useTorch(mode: TorchMode, rate: number, channels: Channels) {
  const [flash, setFlash] = useState(false);
  const { sender, sending } = useMorseSender();
  const on = flash || sending.playing;
  const turnOff = (): void => {
    sender.stop();
    nativePhone.torch(false);
    setFlash(false);
  };
  const turnOn = (wanted: TorchMode): void => {
    turnOff();
    if (wanted === 'sos') {
      sender.start({ words: SOS, unit: DOT_MS, channels, repeat: true });
    } else if (nativePhone.torch(true)) {
      setFlash(true);
    } else {
      toast('O flash não respondeu. Feche o app de câmera e tente de novo.');
    }
  };
  useEffect(() => {
    if (!flash || mode !== 'blink') {
      return undefined;
    }
    let lit = true;
    const timer = setInterval(() => {
      lit = !lit;
      nativePhone.torch(lit);
    }, 500 / rate);

    return () => clearInterval(timer);
  }, [flash, mode, rate]);
  useEffect(() => () => void nativePhone.torch(false), []);
  useAppActive((active) => {
    if (!active) {
      turnOff();
    }
  });

  return { on, turnOn, turnOff, sending };
}
