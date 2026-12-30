import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';

export const themeSetting = defineSetting('theme', z.enum(['auto', 'light', 'dark']).catch('auto'));

export const NEXT_THEME = { auto: 'light', light: 'dark', dark: 'auto' } as const;
export const THEME_NAMES = { auto: 'Tema do sistema', light: 'Tema claro', dark: 'Tema escuro' } as const;
