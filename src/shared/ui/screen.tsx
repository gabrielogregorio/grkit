import { useKeepAwake } from 'expo-keep-awake';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/shared/theme/use-theme';

interface Props {
  readonly children: ReactNode;
  /** A fixed screen fills the height and does not scroll. */
  readonly fixed?: boolean;
}

function KeepAwake() {
  useKeepAwake();

  return null;
}

export function Screen({ children, fixed = false, keepAwake = false }: Props & { readonly keepAwake?: boolean }) {
  const { palette } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const padding = { paddingBottom: bottom + 16 };
  const page = [styles.page, { backgroundColor: palette.background }];

  return (
    <>
      {keepAwake && <KeepAwake />}
      {fixed ? (
        <View style={[page, styles.body, padding]}>{children}</View>
      ) : (
        <ScrollView style={page} contentContainerStyle={[styles.body, padding]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  body: { gap: 12, paddingHorizontal: 16, paddingTop: 4 },
});
