import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'back'];

export function Keypad({ onPress }: { readonly onPress: (key: string) => void }) {
  const { palette } = useTheme();

  return (
    <View style={styles.pad}>
      {KEYS.map((key) => (
        <Pressable
          key={key}
          accessibilityRole="button"
          accessibilityLabel={key === 'back' ? 'Apagar' : key}
          onPress={() => onPress(key)}
          style={({ pressed }) => [styles.key, { backgroundColor: pressed ? palette.well : palette.panel }]}
        >
          <Text style={[styles.digit, { color: palette.ink }]}>{key === 'back' ? '⌫' : key}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  digit: { fontSize: 24 },
  key: { alignItems: 'center', borderRadius: 10, flexBasis: '31%', flexGrow: 1, height: 54, justifyContent: 'center' },
  pad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
