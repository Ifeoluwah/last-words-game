import { PRIVATE } from '../shared/privateRoom.ts';
import type { PrivateStatus } from '../shared/privateRoom.ts';
import { ApiFailure, api } from './api.ts';
import type { FriendMatch } from './friend.ts';
import { showMatchSummary } from './ui/matchSummary.ts';

type Next = { lobby: (s: PrivateStatus) => void; solo: () => void; home: () => void };

/**
 * 0:00 in a friend match. Sends your score to the room (and nowhere else), shows the summary, and polls the room for
 * your friend's score and their choice. Rematch takes you back to the room's lobby (same room, same code), where the
 * host picks the mode again and presses START. If your friend pressed Rematch first: "u/name wants a rematch" with
 * Join / Leave. If they left: Play solo / Home. Home leaves the room.
 */
export const endFriendMatch = (m: FriendMatch, myScore: number, next: Next): void => {
  const ui = showMatchSummary({ mode: m.mode, me: m.me.n, myScore, friend: m.friend.n }, () => rematch(), () => home());
  const theirSlot = m.you === 1 ? 2 : 1;
  const since = Date.now();
  let done = false;
  let haveScore = false;
  let invited = false;
  let waitingNote = false;

  const finish = (): void => {
    done = true;
    window.clearInterval(timer);
  };
  const left = (): void => {
    finish();
    ui.friendLeft(`u/${m.friend.n} left the room.`, () => {
      void api.friendLeave(m.code).catch(() => undefined);
      next.solo();
    });
  };

  const see = (s: PrivateStatus): void => {
    if (done) return;
    const theirs = s.results[theirSlot];
    if (theirs !== undefined && !haveScore) {
      haveScore = true;
      ui.setFriendScore(theirs);
      if (waitingNote) ui.say('');
    }
    if (s.closed || !s.guest) return left();
    if (s.back[theirSlot] && !invited) {
      invited = true;
      ui.invite(`u/${m.friend.n} wants a rematch`, () => rematch(), () => home());
    }
  };
  const failed = (e: unknown): void => {
    if (e instanceof ApiFailure && (e.code === 'not_found' || e.code === 'forbidden')) left();
  };

  const tick = (): void => {
    if (done) return;
    // Out of lives early, or a slow phone: your friend may still be playing. Their score shows up when they finish.
    if (!haveScore && !waitingNote && Date.now() - since > PRIVATE.resultWaitSeconds * 1000) {
      waitingNote = true;
      ui.say(`Waiting for u/${m.friend.n} to finish…`);
    }
    void api.friendStatus(m.code).then(see, failed);
  };
  const timer = window.setInterval(tick, PRIVATE.pollMs);
  void api.friendResult(m.code, m.match, myScore).then(see, failed);

  /** Back to the room's lobby. */
  const rematch = (): void => {
    if (done) return;
    ui.say('Back to the room…');
    void api.friendRematch(m.code).then(
      (s) => {
        if (done) return;
        finish();
        next.lobby(s);
      },
      (e: unknown) => {
        if (e instanceof ApiFailure && e.code === 'not_found') return left();
        ui.say(e instanceof ApiFailure ? e.message : 'Network hiccup. Try again.');
      },
    );
  };
  const home = (): void => {
    finish();
    void api.friendLeave(m.code).catch(() => undefined);
    next.home();
  };
};
