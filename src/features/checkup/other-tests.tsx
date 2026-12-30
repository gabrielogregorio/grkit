import { useEffect, useEffectEvent, useState } from 'react';
import { formatNumber, formatReading } from '@/shared/format/format-number';
import { fresh } from '@/shared/location/fresh';
import { useGps } from '@/shared/location/use-gps';
import { milliamps } from '@/shared/phone/milliamps';
import { nativePhone } from '@/shared/phone/native-phone';
import { phone } from '@/shared/phone/phone';
import { useVolumeKeys } from '@/shared/phone/use-volume-keys';
import { TouchTest } from '@/shared/touch/touch-test';
import { toast } from '@/shared/ui/toast';
import { useSampled } from '@/shared/ui/use-sampled';
import { AskSheet } from './ask-sheet';
import type { CheckProps } from './check';
import { WatchSheet } from './watch-sheet';

/** `BatteryManager.BATTERY_STATUS_CHARGING`. */
const CHARGING = 2;
const BATTERY_MS = 700;

export function ScreenTouchTest({ onResult, onClose }: CheckProps) {
  return <TouchTest onComplete={() => onResult('pass')} onClose={onClose} />;
}

export function VibrationTest(props: CheckProps) {
  return (
    <AskSheet
      title="Vibração"
      question="As três forças devem ser diferentes."
      actions={[
        { label: 'Fraca', act: () => nativePhone.vibrate(500, 50) },
        { label: 'Média', act: () => nativePhone.vibrate(500, 140) },
        { label: 'Forte', act: () => nativePhone.vibrate(500, 255) },
      ]}
      {...props}
    />
  );
}

export function FlashTest(props: CheckProps) {
  return (
    <AskSheet
      title="Flash"
      question="A luz de trás deve acender e apagar."
      actions={[
        { label: 'Acender', act: () => nativePhone.torch(true) },
        { label: 'Apagar', act: () => nativePhone.torch(false) },
      ]}
      stop={() => nativePhone.torch(false)}
      {...props}
    />
  );
}

export function VolumeKeysTest(props: CheckProps) {
  const [pressed, setPressed] = useState<readonly boolean[]>([]);
  useVolumeKeys((up) => setPressed((before) => [...before, up]));
  const last = pressed.at(-1) ? 'volume +' : 'volume −';

  return (
    <WatchSheet
      title="Botões de volume"
      instruction="Aperte volume + e volume −."
      reading={pressed.length === 0 ? 'aguardando' : last}
      passed={pressed.includes(true) && pressed.includes(false) ? '' : null}
      {...props}
    />
  );
}

/** The dialog is the one of Android. */
export function BiometricTest({ onResult, onClose }: CheckProps) {
  const finish = useEffectEvent((answer: string) => {
    if (answer === 'ok') {
      onResult('pass');
    } else if (answer !== 'cancel') {
      toast(answer);
    }
    onClose();
  });
  useEffect(() => {
    void nativePhone.biometric().then((answer) => finish(answer));
  }, []);

  return null;
}

export function GpsTest(props: CheckProps) {
  const {
    state: { enabled, fix, satellitesUsed, satellitesVisible },
  } = useGps({ askOnOpen: true });
  const current = fresh(fix);

  return (
    <WatchSheet
      title="GPS"
      instruction="Vá para perto da janela ou para fora. Pode levar um minuto."
      reading={enabled ? `${satellitesUsed} de ${satellitesVisible} satélites` : 'Localização desligada nos ajustes'}
      passed={current && `± ${formatReading(current.accuracy)} m com ${satellitesUsed} satélites`}
      {...props}
    />
  );
}

export function ChargingTest(props: CheckProps) {
  const { current, plugged, status, voltage } = useSampled(BATTERY_MS, () => phone.battery());
  const flow = `${formatNumber(milliamps(current))} mA`;

  return (
    <WatchSheet
      title="Carregamento"
      instruction="Ligue o carregador (ou tire e ligue de novo)."
      reading={flow}
      passed={plugged && status === CHARGING ? `${flow} a ${formatReading(voltage, 2)} V` : null}
      {...props}
    />
  );
}
