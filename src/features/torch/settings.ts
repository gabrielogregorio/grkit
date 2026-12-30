import { CHANNEL_FIELDS } from '@/shared/morse/channels';
import { defineSetting } from '@/shared/settings/define-setting';
import { formOf } from '@/shared/settings/form-of';

export const sosChannelsSetting = defineSetting('sosChannels', formOf(CHANNEL_FIELDS));
