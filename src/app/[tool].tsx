import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { findFeature } from '@/features/catalog';

export default function ToolRoute() {
  const { tool } = useLocalSearchParams<{ tool: string }>();
  const feature = findFeature(tool);
  if (!feature) {
    return <Redirect href="/" />;
  }

  return (
    <>
      <Stack.Screen options={{ title: feature.title }} />
      <feature.Screen />
    </>
  );
}
