import type * as Phaser from 'phaser';
import type { RunMode } from '../shared/api.ts';
import { api } from './api.ts';
import { session } from './session.ts';
import { toast } from './ui/dom.ts';

/** Start the Game scene in a mode. Race fetches today's recorded ghosts first; if that fails it still starts, with none. */
export const startMode = async (scene: Phaser.Scene, mode: RunMode): Promise<void> => {
  const sess = session();
  sess.mode = mode;
  sess.ghosts = [];
  delete sess.race;
  if (mode === 'race') {
    try {
      sess.ghosts = (await api.ghosts()).ghosts;
    } catch {
      toast("Couldn't summon the ghosts. Racing the fog alone.");
    }
  }
  scene.scene.start('Game');
};
