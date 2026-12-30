import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/shared/theme/use-theme';

interface Props {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

export function Sheet({ title, onClose, children }: Props) {
  const { palette } = useTheme();
  const { bottom } = useSafeAreaInsets();

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={styles.veil}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onClose} style={styles.outside} />
        <View style={[styles.sheet, { backgroundColor: palette.background }]}>
          <ScrollView
            contentContainerStyle={[styles.content, { paddingBottom: bottom + 16 }]}
            keyboardShouldPersistTaps="handled"
          >
            <Text accessibilityRole="header" style={[styles.title, { color: palette.ink }]}>
              {title}
            </Text>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, padding: 16 },
  outside: { flex: 1 },
  sheet: { borderTopLeftRadius: 18, borderTopRightRadius: 18, flexShrink: 1, maxHeight: '88%' },
  title: { fontSize: 20, fontWeight: '500' },
  veil: { backgroundColor: 'rgba(23, 25, 26, 0.5)', flex: 1 },
});
