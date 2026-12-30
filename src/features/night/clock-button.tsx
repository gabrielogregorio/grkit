import { useState } from 'react';
import { BigNumber } from '@/shared/ui/big-number';
import { Button } from '@/shared/ui/button';
import { Sheet } from '@/shared/ui/sheet';
import { Slider } from '@/shared/ui/slider';
import { minuteText } from './texts';

interface Props {
  readonly label: string;
  /** Minute of the day. */
  readonly value: number;
  readonly onChange: (minute: number) => void;
}

const MINUTE_STEP = 5;

export function ClockButton({ label, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [hour, minute] = [Math.floor(value / 60), value % 60];

  return (
    <>
      <Button label={`${label} ${minuteText(value)}`} onPress={() => setOpen(true)} />
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}>
          <BigNumber value={minuteText(value)} />
          <Slider
            label="Hora"
            value={hour}
            minimum={0}
            maximum={23}
            onChange={(next) => onChange(next * 60 + minute)}
          />
          <Slider
            label="Minuto"
            value={minute}
            minimum={0}
            maximum={60 - MINUTE_STEP}
            step={MINUTE_STEP}
            onChange={(next) => onChange(hour * 60 + next)}
          />
          <Button label="Pronto" kind="primary" onPress={() => setOpen(false)} />
        </Sheet>
      )}
    </>
  );
}
