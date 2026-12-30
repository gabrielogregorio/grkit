import { copyText } from '@/shared/phone/copy-text';
import { ListRow } from '@/shared/ui/list-row';
import type { ReceivedMessage } from './settings';

const dateOf = (time: number): string =>
  new Date(time).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });

/** A touch copies the message. */
export function MessageList({ messages }: { readonly messages: readonly ReceivedMessage[] }) {
  return messages.map(({ text, unit, time }) => (
    <ListRow
      key={time}
      title={text}
      detail={`${dateOf(time)}, ponto de ${unit} ms`}
      onPress={() => void copyText(text)}
    />
  ));
}
