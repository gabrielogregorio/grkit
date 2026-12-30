import { clockText } from '@/shared/format/clock-text';
import { nativePhone } from '@/shared/phone/native-phone';
import { askPermission } from '@/shared/phone/permission';
import { useSetting } from '@/shared/settings/use-setting';
import { toast } from '@/shared/ui/toast';
import { timersSetting } from './settings';
import { nextId, type Timer } from './timer';

function arm({ id, endsAt, label }: Timer): void {
  if (!nativePhone.timerSet(id, endsAt, label)) {
    toast('O Android bloqueou o alarme exato. Deixe o app aberto até terminar.');
  }
}

/** The timers and the alarms of the system that ring them, always changed together. */
export function useTimers() {
  const [timers, setTimers] = useSetting(timersSetting);

  return {
    timers,
    start: async (duration: number, label: string): Promise<void> => {
      if (!(await askPermission('notifications'))) {
        toast('Sem permissão de notificação o timer não toca.');
      }
      const current = timersSetting.read();
      const timer = {
        id: nextId(current),
        label: label.trim() || `Timer de ${clockText(duration)}`,
        duration,
        endsAt: Date.now() + duration,
        remaining: null,
      };
      arm(timer);
      setTimers([timer, ...current]);
    },
    change: (timer: Timer, next: Timer): void => {
      nativePhone.timerCancel(timer.id);
      if (next.remaining === null) {
        arm(next);
      }
      setTimers(timers.map((candidate) => (candidate.id === timer.id ? next : candidate)));
    },
    remove: ({ id }: Timer): void => {
      nativePhone.timerCancel(id);
      setTimers(timers.filter((candidate) => candidate.id !== id));
    },
  };
}
