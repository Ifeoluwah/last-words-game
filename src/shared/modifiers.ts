import type { ModifierId } from './types.ts';

/** Sunday modifiers. The physics effects live in `sim/step.ts`; Pitch Black is rendered by the client. */
export const MODIFIER_NAMES: Record<ModifierId, string> = {
  'low-gravity': 'Low Gravity',
  ice: 'Ice Floors',
  inverted: 'Inverted Controls',
  'pitch-black': 'Pitch Black',
};
