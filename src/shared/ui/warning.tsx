import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

export function Warning({ children }: { readonly children: ReactNode }) {
  const { palette } = useTheme();

  return (
    <Text style={[styles.warning, { backgroundColor: palette.panel, borderColor: palette.warn, color: palette.ink }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({ warning: { borderLeftWidth: 4, fontSize: 15, padding: 10 } });
