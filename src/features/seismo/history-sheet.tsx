import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatNumber } from '@/shared/format/format-number';
import { useSetting } from '@/shared/settings/use-setting';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { confirm } from '@/shared/ui/confirm';
import { Note } from '@/shared/ui/note';
import { Sheet } from '@/shared/ui/sheet';
import { shortDate } from './dates';
import { intensity } from './intensity';
import { quakeStore } from './quake-store';
import { quakesSetting, type Quake } from './settings';

interface Props {
  readonly onOpen: (quake: Quake) => void;
  readonly onClose: () => void;
}

export function HistorySheet({ onOpen, onClose }: Props) {
  const { palette } = useTheme();
  const [quakes] = useSetting(quakesSetting);
  const removeAll = (): void =>
    confirm(
      { title: 'Apagar o histórico?', message: `${quakes.length} registros serão apagados.`, action: 'Apagar' },
      () => {
        quakeStore.clear();
        onClose();
      },
    );

  return (
    <Sheet title="Histórico de tremores" onClose={onClose}>
      {quakes.length === 0 && <Note>Nenhum tremor ainda. Bata de leve na mesa ou use Simular.</Note>}
      {quakes.map((quake) => (
        <Pressable
          key={quake.id}
          accessibilityRole="button"
          onPress={() => onOpen(quake)}
          style={[styles.quake, { backgroundColor: palette.panel, borderColor: palette.line }]}
        >
          <View>
            <Text style={[styles.name, { color: palette.ink }]}>{shortDate(quake.id)}</Text>
            <Text style={{ color: palette.mute }}>
              {`${quake.simulated ? 'Simulação, ' : ''}${formatNumber(quake.duration, 1)} s, ${formatNumber(quake.frequency, 1)} Hz`}
            </Text>
          </View>
          <Text style={{ color: palette.ink }}>{`${intensity(quake.peak).roman}, ${intensity(quake.peak).name}`}</Text>
        </Pressable>
      ))}
      {quakes.length > 0 && <Button label="Apagar todos" onPress={removeAll} />}
      <Button label="Fechar" kind="primary" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 16 },
  quake: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
  },
});
