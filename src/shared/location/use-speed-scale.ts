import { useEffect } from 'react';
import { nativePhone } from '@/shared/phone/native-phone';
import { useSetting } from '@/shared/settings/use-setting';
import { SPEED_SCALES, speedLimitSetting, speedUnitSetting, type SpeedUnit } from './speed';

/** Unit and limit chosen by the person. The native side beeps over the limit, even in the background. */
export function useSpeedScale() {
  const [unit, setUnit] = useSetting(speedUnitSetting);
  const [limit, setLimit] = useSetting(speedLimitSetting);
  const scale = SPEED_SCALES[unit];
  useEffect(() => nativePhone.gpsLimit(limit / scale.factor), [limit, scale.factor]);

  return {
    unit,
    scale,
    limit,
    setLimit,
    changeUnit: (next: SpeedUnit): void => {
      setLimit(Math.round((limit / scale.factor) * SPEED_SCALES[next].factor));
      setUnit(next);
    },
  };
}
