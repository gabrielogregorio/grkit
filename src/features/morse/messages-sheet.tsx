import { copyText } from '@/shared/phone/copy-text';
import { useSetting } from '@/shared/settings/use-setting';
import { Button } from '@/shared/ui/button';
import { confirm } from '@/shared/ui/confirm';
import { Note } from '@/shared/ui/note';
import { Row } from '@/shared/ui/row';
import { Sheet } from '@/shared/ui/sheet';
import { MessageList } from './message-list';
import { morseLogSetting } from './settings';

export function MessagesSheet({ onClose }: { readonly onClose: () => void }) {
  const [messages, setMessages] = useSetting(morseLogSetting);
  const everything = (): string =>
    messages.map(({ time, text }) => `${new Date(time).toLocaleString('pt-BR')}  ${text}`).join('\n');

  return (
    <Sheet title="Mensagens recebidas" onClose={onClose}>
      {messages.length === 0 ? (
        <Note>Nenhuma ainda.</Note>
      ) : (
        <Row>
          <Button label="Copiar tudo" onPress={() => void copyText(everything())} />
          <Button
            label="Apagar tudo"
            onPress={() =>
              confirm(
                {
                  title: 'Apagar mensagens?',
                  message: `${messages.length} mensagens serão apagadas.`,
                  action: 'Apagar',
                },
                () => {
                  setMessages([]);
                  onClose();
                },
              )
            }
          />
        </Row>
      )}
      <MessageList messages={messages} />
      <Button label="Fechar" onPress={onClose} />
    </Sheet>
  );
}
