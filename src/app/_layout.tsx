import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '@/shared/theme/use-theme';

export default function RootLayout() {
  const { dark, palette } = useTheme();

  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: palette.background },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: palette.background },
          headerTintColor: palette.ink,
        }}
      >
        {/* A widget pressed again returns to its tool, instead of piling up another one with its sensors on. */}
        <Stack.Screen name="[tool]" dangerouslySingular />
      </Stack>
    </>
  );
}
