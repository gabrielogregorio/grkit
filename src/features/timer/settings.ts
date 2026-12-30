import { defineSetting } from '@/shared/settings/define-setting';
import { listOf } from '@/shared/settings/list-of';
import { Timer } from './timer';

export const timersSetting = defineSetting('timers', listOf(Timer).catch([]), 'record');
