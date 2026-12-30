import { useEffect, useEffectEvent, useState } from 'react';
import { nativePhone } from '@/shared/phone/native-phone';
import { phone } from '@/shared/phone/phone';
import { useSetting } from '@/shared/settings/use-setting';
import { tapsSetting, type TapForm } from './settings';
import { fromPlan, toPlan } from './tap-form';

const POLL_MS = 500;

/** The form and the service, kept equal: both this page and the floating panel change the plan. */
export function useTaps() {
  const [form, setForm] = useSetting(tapsSetting);
  const [state, setState] = useState(() => phone.tapState());
  const change = (changes: Partial<TapForm>): void => {
    const next = { ...form, ...changes };
    setForm(next);
    void nativePhone.tapConfigure(JSON.stringify(toPlan(next)));
  };
  const takePlan = useEffectEvent(() => change(fromPlan(phone.tapPlan(), form)));
  const refresh = useEffectEvent(() => {
    const now = phone.tapState();
    if (now.edits !== state.edits) {
      takePlan();
    }
    setState(now);
  });
  useEffect(() => {
    takePlan();
    const timer = setInterval(() => refresh(), POLL_MS);

    return () => clearInterval(timer);
  }, []);

  return { form, change, state };
}
