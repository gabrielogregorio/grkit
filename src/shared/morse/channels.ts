import * as z from 'zod';

export const TONE_HZ = 650;
export const CHANNELS = [
  ['lamp', 'Flash'],
  ['screen', 'Tela'],
  ['sound', 'Som'],
  ['vibration', 'Vibração'],
] as const;
export type Channel = (typeof CHANNELS)[number][0];
/** Any mix of what a phone can signal with. */
export type Channels = Readonly<Record<Channel, boolean>>;

export const NO_CHANNELS: Channels = { lamp: false, screen: false, sound: false, vibration: false };
/** Fields for a saved form. */
export const CHANNEL_FIELDS = {
  lamp: z.boolean().catch(true),
  screen: z.boolean().catch(false),
  sound: z.boolean().catch(false),
  vibration: z.boolean().catch(false),
};
