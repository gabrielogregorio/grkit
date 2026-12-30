import { Stack } from 'expo-router';

/** Takes the title bar away while it is on the screen. */
export function HideHeader() {
  return <Stack.Screen options={{ headerShown: false }} />;
}
