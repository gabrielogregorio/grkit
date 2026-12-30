import { useColorScheme } from 'react-native';
import { useSetting } from '@/shared/settings/use-setting';
import { DARK, LIGHT, type Palette } from './palette';
import { themeSetting } from './theme-setting';

export function useTheme(): { readonly dark: boolean; readonly palette: Palette } {
  const system = useColorScheme();
  const [choice] = useSetting(themeSetting);
  const dark = choice === 'auto' ? system === 'dark' : choice === 'dark';

  return { dark, palette: dark ? DARK : LIGHT };
}
