import { useEffect, useEffectEvent } from 'react';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Row } from '@/shared/ui/row';
import { Sheet } from '@/shared/ui/sheet';
import type { CheckProps } from './check';
import { VerdictButtons } from './verdict-buttons';

interface Props extends CheckProps {
  readonly title: string;
  readonly question: string;
  /** Each one makes the hardware do something. */
  readonly actions: readonly { readonly label: string; readonly act: () => void }[];
  readonly stop?: () => void;
}

export function AskSheet({ title, question, actions, stop, onResult, onClose }: Props) {
  const quiet = useEffectEvent(() => stop?.());
  useEffect(() => () => quiet(), []);

  return (
    <Sheet title={title} onClose={onClose}>
      <Note>{question}</Note>
      <Row>
        {actions.map(({ label, act }) => (
          <Button key={label} label={label} onPress={act} />
        ))}
      </Row>
      <VerdictButtons onResult={onResult} onClose={onClose} />
    </Sheet>
  );
}
