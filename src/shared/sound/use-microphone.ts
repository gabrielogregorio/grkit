import { useEffect, useEffectEvent, useState } from 'react';
import { nativePhone } from '@/shared/phone/native-phone';
import { askPermission } from '@/shared/phone/permission';
import { useAppActive } from '@/shared/phone/use-app-active';
import { toast } from '@/shared/ui/toast';
import { readMicrophone } from './microphone';

/** Half the time of a block, so none is lost. */
const POLL_MS = 20;
export type MicSource = 'unprocessed' | 'voice';

/** Listens while the component is open and `active`. Null while the microphone is not giving sound. */
export function useMicrophone(
  onBlock: (samples: Float64Array, source: MicSource, number: number) => void,
  active = true,
): MicSource | null {
  const [source, setSource] = useState<MicSource | null>(null);
  const handle = useEffectEvent(onBlock);
  const [visits, setVisits] = useState(0);
  // Android takes the microphone from an app that leaves the front.
  useAppActive((front) => front && setVisits((count) => count + 1));
  useEffect(() => {
    if (!active) {
      return undefined;
    }
    let open = true;
    const start = async (): Promise<void> => {
      const given = await askPermission('microphone');
      if (!given) {
        toast('Sem o microfone esta ferramenta não funciona.');
      } else if (open) {
        const answer = nativePhone.micStart();
        if (answer === '') {
          toast('O microfone está ocupado por outro app.');
        } else {
          setSource(answer === 'unprocessed' ? 'unprocessed' : 'voice');
        }
      }
    };
    void start();

    return () => {
      open = false;
      setSource(null);
      nativePhone.micStop();
    };
  }, [active, visits]);
  useEffect(() => {
    if (source === null) {
      return undefined;
    }
    let last = -1;
    let awake = false;
    const timer = setInterval(() => {
      const block = readMicrophone(last);
      if (block) {
        last = block.number;
        // The microphone gives pure zeros while it wakes up, and they would count as the quietest sound of all.
        awake ||= block.samples.some((sample) => sample !== 0);
        if (awake) {
          handle(block.samples, source, block.number);
        }
      }
    }, POLL_MS);

    return () => clearInterval(timer);
  }, [source]);

  return source;
}
