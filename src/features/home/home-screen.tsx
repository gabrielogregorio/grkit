import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { featuresByGroup } from '@/features/catalog';
import { useSetting } from '@/shared/settings/use-setting';
import { NEXT_THEME, THEME_NAMES, themeSetting } from '@/shared/theme/theme-setting';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { Screen } from '@/shared/ui/screen';
import { RestoreSheet } from './restore-sheet';
import { ToolCard } from './tool-card';

export function HomeScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const [restoring, setRestoring] = useState(false);
  const [theme, setTheme] = useSetting(themeSetting);

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: 'GRKit',
          headerTitleStyle: styles.brand,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Trocar tema. Agora: ${THEME_NAMES[theme]}`}
              hitSlop={12}
              onPress={() => setTheme(NEXT_THEME[theme])}
            >
              <Icon name="theme" color={palette.ink} />
            </Pressable>
          ),
        }}
      />
      {featuresByGroup().map(({ group, features }) => (
        <View key={group} style={styles.group}>
          <Text accessibilityRole="header" style={[styles.title, { color: palette.mute }]}>
            {group}
          </Text>
          <View style={styles.cards}>
            {features.map(({ id, title, icon }) => (
              <ToolCard
                key={id}
                title={title}
                icon={icon}
                onPress={() => router.push({ pathname: '/[tool]', params: { tool: id } })}
              />
            ))}
          </View>
        </View>
      ))}
      <Button label="Restaurar padrão" onPress={() => setRestoring(true)} />
      {restoring && <RestoreSheet onClose={() => setRestoring(false)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { fontSize: 26, fontWeight: '700' },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  group: { gap: 8 },
  title: { fontSize: 15, fontWeight: '500' },
});
