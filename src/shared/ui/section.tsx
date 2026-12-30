import { StyleSheet, Text } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

export function Section({ children }: { readonly children: string }) {
  const { palette } = useTheme();

  return (
    <Text accessibilityRole="header" style={[styles.section, { color: palette.ink }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({ section: { fontSize: 18, fontWeight: '500', marginTop: 8 } });
