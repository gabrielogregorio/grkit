import { useState } from 'react';
import { phone } from '@/shared/phone/phone';
import { saveText } from '@/shared/phone/save-text';
import { findSensor } from '@/shared/phone/sensor-stream';
import { useSetting } from '@/shared/settings/use-setting';
import { Button } from '@/shared/ui/button';
import { confirm } from '@/shared/ui/confirm';
import { ListRow } from '@/shared/ui/list-row';
import { Note } from '@/shared/ui/note';
import { Row } from '@/shared/ui/row';
import { Screen } from '@/shared/ui/screen';
import { StatusText } from '@/shared/ui/status-text';
import { toast } from '@/shared/ui/toast';
import type { Check } from './check';
import { CHECKS } from './checks';
import { VERDICTS, reportText, summaryText } from './report';
import { checkupSetting, type Result } from './settings';

const NOT_TESTED = { label: 'Testar', tone: 'plain' } as const;

const hasDetail = (result: Result | undefined): result is Result => result !== undefined && result.detail !== '';

export function CheckupScreen() {
  const [results, setResults] = useSetting(checkupSetting);
  const [open, setOpen] = useState<Check | null>(null);
  const save = ({ id }: Check, result: Result): void => setResults({ ...results, [id]: result });
  const run = (check: Check): void => {
    if (check.sensor !== undefined && findSensor(check.sensor) === null) {
      save(check, { verdict: 'absent', detail: '' });
    } else {
      setOpen(check);
    }
  };
  const runNext = (): void => {
    const next = CHECKS.find(({ id }) => !results[id]);
    if (next) {
      run(next);
    } else {
      toast('Tudo testado. Toque em um item para repetir.');
    }
  };
  const restart = (): void =>
    confirm({ title: 'Recomeçar o check-up?', message: 'Os resultados atuais somem.', action: 'Recomeçar' }, () =>
      setResults({}),
    );
  const exportReport = (): void =>
    void saveText(
      `grkit-checkup-${Date.now()}.txt`,
      'text/plain',
      reportText(phone.device(), new Date(), CHECKS, results),
    );

  return (
    <>
      <Screen keepAwake>
        <StatusText>{summaryText(CHECKS, results)}</StatusText>
        <Button label="Fazer o próximo" kind="primary" onPress={runNext} />
        {CHECKS.map((check) => {
          const result = results[check.id];
          const { label, tone } = result ? VERDICTS[result.verdict] : NOT_TESTED;

          return (
            <ListRow
              key={check.id}
              title={check.title}
              detail={hasDetail(result) ? result.detail : check.detail}
              value={label}
              tone={tone}
              onPress={() => run(check)}
            />
          );
        })}
        <Row>
          <Button label="Recomeçar" onPress={restart} />
          <Button label="Exportar laudo" onPress={exportReport} />
        </Row>
        <Note>Bom para conferir um celular usado antes de comprar.</Note>
      </Screen>
      {open && (
        <open.Test onResult={(verdict, detail = '') => save(open, { verdict, detail })} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
