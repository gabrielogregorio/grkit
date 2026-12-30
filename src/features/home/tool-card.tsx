import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';
import { Icon, type IconName } from '@/shared/ui/icon';

interface Props {
  readonly title: string;
  readonly icon: IconName;
  readonly onPress: () => void;
}

export function ToolCard({ title, icon, onPress }: Props) {
  const { palette } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? palette.well : palette.panel }]}
    >
      <Icon name={icon} color={palette.ink} />
      <Text style={[styles.title, { color: palette.ink }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    borderRadius: 12,
    gap: 8,
    minHeight: 92,
    paddingHorizontal: 4,
    paddingVertical: 12,
    width: '31.5%',
  },
  title: { fontSize: 14, textAlign: 'center' },
});
