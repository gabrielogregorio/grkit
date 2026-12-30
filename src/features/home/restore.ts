import { quakeStore } from '@/features/seismo/quake-store';
import { timersSetting } from '@/features/timer/settings';
import { nativePhone } from '@/shared/phone/native-phone';
import { phone } from '@/shared/phone/phone';
import { resetSettings } from '@/shared/settings/define-setting';

export function restoreOptions(): void {
  resetSettings(['option']);
  nativePhone.gpsLimit(0);
  void nativePhone.nightEnable(false);
  void nativePhone.nightConfigure('{}');
  void nativePhone.tapShow(false);
  void nativePhone.tapConfigure('{}');
}

export function restoreCalibrations(): void {
  resetSettings(['calibration']);
}

export function restoreEverything(): void {
  if (phone.gps().trip) {
    nativePhone.tripStop();
  }
  timersSetting.read().forEach(({ id }) => nativePhone.timerCancel(id));
  phone.trips().forEach(({ id }) => nativePhone.tripDelete(id));
  quakeStore.clear();
  restoreOptions();
  resetSettings(['calibration', 'record']);
}
