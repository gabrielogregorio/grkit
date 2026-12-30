import { saveText } from '@/shared/phone/save-text';
import { useSetting } from '@/shared/settings/use-setting';
import { Button } from '@/shared/ui/button';
import { confirm } from '@/shared/ui/confirm';
import { ListRow } from '@/shared/ui/list-row';
import { Note } from '@/shared/ui/note';
import { Row } from '@/shared/ui/row';
import { Sheet } from '@/shared/ui/sheet';
import { codesCsv } from './codes-csv';
import { describeCode } from './describe';
import { codesSetting, type ReadCode } from './settings';

interface Props {
  readonly onOpen: (code: ReadCode) => void;
  readonly onClose: () => void;
}

const dateOf = (time: number): string =>
  new Date(time).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function HistorySheet({ onOpen, onClose }: Props) {
  const [codes, setCodes] = useSetting(codesSetting);

  return (
    <Sheet title="Histórico" onClose={onClose}>
      {codes.length === 0 ? (
        <Note>Nenhum código lido ainda.</Note>
      ) : (
        <Row>
          <Button
            label="Salvar CSV"
            onPress={() => void saveText(`grkit-codigos-${Date.now()}.csv`, 'text/csv', codesCsv(codes))}
          />
          <Button
            label="Apagar tudo"
            onPress={() =>
              confirm(
                { title: 'Apagar histórico?', message: `${codes.length} códigos serão apagados.`, action: 'Apagar' },
                () => {
                  setCodes([]);
                  onClose();
                },
              )
            }
          />
        </Row>
      )}
      {codes.map((code) => (
        <ListRow
          key={code.text}
          title={code.text}
          detail={`${describeCode(code.text, code.format).title}, ${dateOf(code.time)}`}
          onPress={() => onOpen(code)}
        />
      ))}
      <Button label="Fechar" onPress={onClose} />
    </Sheet>
  );
}
