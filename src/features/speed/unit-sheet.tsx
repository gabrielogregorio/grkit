import { SPEED_SCALES, SPEED_UNITS, type SpeedUnit } from '@/shared/location/speed';
import { Button } from '@/shared/ui/button';
import { Sheet } from '@/shared/ui/sheet';

interface Props {
  readonly unit: SpeedUnit;
  readonly onChange: (unit: SpeedUnit) => void;
  readonly onClose: () => void;
}

export function UnitSheet({ unit, onChange, onClose }: Props) {
  return (
    <Sheet title="Unidade" onClose={onClose}>
      {SPEED_UNITS.map((option) => (
        <Button
          key={option}
          label={SPEED_SCALES[option].name}
          on={option === unit}
          onPress={() => {
            onChange(option);
            onClose();
          }}
        />
      ))}
    </Sheet>
  );
}
