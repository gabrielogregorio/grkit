import { StyleSheet, View } from 'react-native';
import { SwitchRow } from '@/shared/ui/switch-row';
import { CHANNELS, type Channel, type Channels } from './channels';

interface Props {
  readonly channels: Channels;
  readonly onChange: (channel: Channel, on: boolean) => void;
}

export function ChannelSwitches({ channels, onChange }: Props) {
  return (
    <View style={styles.grid}>
      {CHANNELS.map(([name, label]) => (
        <View key={name} style={styles.cell}>
          <SwitchRow label={label} on={channels[name]} onChange={(on) => onChange(name, on)} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { flexBasis: '45%', flexGrow: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
