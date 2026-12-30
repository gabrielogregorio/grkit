import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import type { Axes, Point } from '@/shared/math/types';
import { useSetting } from '@/shared/settings/use-setting';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Sheet } from '@/shared/ui/sheet';
import { LYING, STANDING, calibrate, readPose } from './calibration';
import { NO_OFFSETS, offsetsSetting } from './settings';

interface Props {
  readonly lying: boolean;
  readonly gravity: Axes;
  readonly onClose: () => void;
}

export function CalibrationSheet({ lying, gravity, onClose }: Props) {
  const { palette } = useTheme();
  const [offsets, setOffsets] = useSetting(offsetsSetting);
  const [first, setFirst] = useState<Point | null>(null);
  const words = lying ? LYING : STANDING;
  const read = (): void => {
    const pose = readPose(gravity, lying);
    if (!first) {
      setFirst(pose);

      return;
    }
    setOffsets(calibrate(first, pose, lying, offsets));
    onClose();
  };

  return (
    <Sheet title={words.title} onClose={onClose}>
      <Text style={[styles.guide, { color: palette.ink }]}>{first ? words.second : words.first}</Text>
      <Button label="Ler" kind="primary" onPress={read} />
      <Button
        label="Voltar ao padrão de fábrica"
        onPress={() => {
          setOffsets(NO_OFFSETS);
          onClose();
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({ guide: { fontSize: 16, lineHeight: 23 } });
