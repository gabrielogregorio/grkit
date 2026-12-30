import { useEffect } from 'react';
import { lastPlaceSetting } from '@/shared/location/last-place';
import { nativePhone } from '@/shared/phone/native-phone';
import { phone } from '@/shared/phone/phone';
import { useAppActive } from '@/shared/phone/use-app-active';
import { useSetting } from '@/shared/settings/use-setting';
import { useSampled } from '@/shared/ui/use-sampled';
import { nightPlan } from './night-plan';
import { nightSetting } from './settings';

const POLL_MS = 250;

/** While the page is open the filter shows whole, whatever the hour, so the person sees what is being set. */
export function useNight() {
  const [form, setForm] = useSetting(nightSetting);
  const [place] = useSetting(lastPlaceSetting);
  const plan = nightPlan(form, place);
  useEffect(() => {
    void nativePhone.nightConfigure(plan);
  }, [plan]);
  useEffect(() => {
    void nativePhone.nightPreview(true);

    return () => void nativePhone.nightPreview(false);
  }, []);
  useAppActive((active) => void nativePhone.nightPreview(active));

  return { form, setForm, place, state: useSampled(POLL_MS, () => phone.nightState()) };
}
