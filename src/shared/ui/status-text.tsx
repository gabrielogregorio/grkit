import { StyleSheet, Text } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

/** One line that says what is going on now. */
export function StatusText({ children }: { readonly children: string }) {
  const { palette } = useTheme();

  return (
    <Text accessibilityLiveRegion="polite" style={[styles.status, { color: palette.ink }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({ status: { fontSize: 16, textAlign: 'center' } });
