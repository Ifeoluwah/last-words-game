import { DT } from './constants.ts';
import { wrapAngle } from './geom.ts';
import type { Snake, World } from './types.ts';
/**
 * Steer a training dummy: straight along its heading, or round in a steady circle. It never boosts or lunges, and it
 * turns back well before the wall so it is still there when the player gets to it.
 */
export const driveDummy = (w: World, s: Snake): void => {
  const plan = s.dummy;
  if (!plan) return;
  s.wantBoost = false;
  s.wantLunge = false;
  if (Math.hypot(s.x, s.y) > w.round.wallR - 140) {
    s.aim = Math.atan2(-s.y, -s.x);
    return;
  }
  s.aim = plan.pattern === 'line' ? plan.heading : wrapAngle(s.angle + plan.turn * DT);
};
