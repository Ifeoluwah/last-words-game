import { poseAt } from './replay.ts';
import { othersMayReturn, refreshBody, reviveAt } from './world.ts';
import { lengthFor } from './constants.ts';
import type { Snake, World } from './types.ts';

/**
 * Move a ghost snake along its recording. It comes into play when the recording says it was alive, goes out when the
 * recording says it died or ended, and stays gone for good once someone has killed it.
 */
export const stepReplay = (w: World, s: Snake): void => {
  const r = s.replay;
  if (!r || r.slain) return;
  const { pose, ended } = poseAt(r.path, w.round.t);
  if (ended) {
    s.alive = false;
    r.slain = true;
    return;
  }
  if (!pose) {
    s.alive = false;
    return;
  }
  if (!s.alive) {
    // In Sudden Death a ghost snake that is out stays out, like a bot: the field only thins.
    if (!othersMayReturn(w)) return;
    // The recorded player is back (or starts): bring the snake in, protected for a moment like any spawn.
    reviveAt(w, s, pose.x, pose.y, pose.angle, pose.mass);
    return;
  }
  s.angle = pose.angle;
  s.aim = pose.angle;
  s.x = pose.x;
  s.y = pose.y;
  s.mass = pose.mass;
  s.peak = Math.max(s.peak, pose.mass);
  s.trail.push(s.x, s.y);
  s.trail.trim(lengthFor(s.mass) + 24);
  refreshBody(s);
};
