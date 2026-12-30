import { Button } from '@/shared/ui/button';
import { Row } from '@/shared/ui/row';
import type { CheckProps } from './check';
import type { Verdict } from './settings';

/** For what only a person can tell. */
export function VerdictButtons({ onResult, onClose }: CheckProps) {
  const judge = (verdict: Verdict) => (): void => {
    onResult(verdict);
    onClose();
  };

  return (
    <Row>
      <Button label="Falhou" onPress={judge('fail')} />
      <Button label="Funcionou" kind="primary" onPress={judge('pass')} />
    </Row>
  );
}
