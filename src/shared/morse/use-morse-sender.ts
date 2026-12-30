import { useEffect, useState } from 'react';
import { useAppActive } from '@/shared/phone/use-app-active';
import { MorseSender, SILENT, type Sending } from './morse-sender';

/** Stops with the screen, and when the app leaves the front. */
export function useMorseSender(): { readonly sender: MorseSender; readonly sending: Sending } {
  const [sending, setSending] = useState(SILENT);
  const [sender] = useState(() => new MorseSender(setSending));
  useEffect(() => () => sender.stop(), [sender]);
  useAppActive((active) => {
    if (!active) {
      sender.stop();
    }
  });

  return { sender, sending };
}
