import { nativePhone } from '@/shared/phone/native-phone';
import { Button } from './button';
import { Warning } from './warning';

/** The one permission shared by the tools that work over other apps. */
export function AccessCard() {
  return (
    <>
      <Warning>
        Falta permitir uma vez: em Acessibilidade, entre em Apps instalados, GRKit, e ligue. Vale para o autoclicker e a
        luz noturna. O GRKit não lê a tela.
      </Warning>
      <Button label="Abrir Acessibilidade" kind="primary" onPress={() => nativePhone.openSettings('accessibility')} />
    </>
  );
}
