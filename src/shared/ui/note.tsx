import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

export function Note({ children }: { readonly children: ReactNode }) {
  const { palette } = useTheme();

  return <Text style={[styles.note, { color: palette.mute }]}>{children}</Text>;
}

const styles = StyleSheet.create({ note: { fontSize: 14, lineHeight: 20 } });
