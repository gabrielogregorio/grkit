import { ChartHistory } from '@/shared/chart/chart-history';
import { milliamps } from '@/shared/phone/milliamps';
import { phone } from '@/shared/phone/phone';

export const LOG_SECONDS = 60;

export class BatteryLog {
  private readonly history = new ChartHistory(LOG_SECONDS);

  read() {
    const battery = phone.battery();
    this.history.add(Date.now() / 1000, [milliamps(battery.current)]);

    return { battery, points: this.history.view() };
  }
}
