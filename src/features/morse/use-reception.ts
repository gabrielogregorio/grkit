import { useEffect, useState } from 'react';
import { useSampled } from '@/shared/ui/use-sampled';
import type { MessageHandler } from './morse-reader';
import type { Receiver } from './receiver';
import { Reception } from './reception';
import { rememberMessage } from './settings';

const FRAME_MS = 60;

/** Keeps one receiver for as long as the component is open. What was being received is closed with it. */
export function useReception<R extends Receiver>(create: (onMessage: MessageHandler) => R) {
  const [receiver] = useState(() => create(rememberMessage));
  const [reception] = useState(() => new Reception(receiver));
  useEffect(() => () => receiver.reader.finish(), [receiver]);

  return { receiver, reception, view: useSampled(FRAME_MS, () => reception.view()) };
}
