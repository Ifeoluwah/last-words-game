import { PRIVATE } from '../shared/privateRoom.ts';
import type { PrivateStatus } from '../shared/privateRoom.ts';
import { ApiFailure, api } from './api.ts';
import { matchOf } from './friend.ts';
import type { FriendMatch } from './friend.ts';
import { showMatchSummary } from './ui/matchSummary.ts';

type Next = { play: (m: FriendMatch) => void; home: () => void };

/**
 * 0:00 in a friend match. Sends your score to the room (and nowhere else), shows the summary, and polls the room for
 * your friend's score and for a rematch. The host's Rematch starts the next match for both; the friend's Rematch waits
 * for the host (and starts at once if the host already has). Home leaves the room.
 */
export const endFriendMatch = (m: FriendMatch, myScore: number, next: Next): void => {
  const ui = showMatchSummary({ mode: m.mode, me: m.me.n, myScore, friend: m.friend.n }, () => rematch(), () => home());
  const theirSlot = m.you === 1 ? 2 : 1;
  const since = Date.now();
  let done = false;
  let haveScore = false;
  let wantsRematch = false;
  let pending: FriendMatch | null = null;
  let waitingNote = false;

  const finish = (): void => {
    done = true;
    window.clearInterval(timer);
  };
  const play = (n: FriendMatch): void => {
    finish();
    next.play(n);
  };
  const gone = (text: string): void => {
    ui.say(text);
    ui.disableRematch();
    finish();
  };

  const see = (s: PrivateStatus): void => {
    if (done) return;
    const theirs = s.results[theirSlot];
    if (theirs !== undefined && !haveScore) {
      haveScore = true;
      ui.setFriendScore(theirs);
      if (waitingNote) ui.say('');
    }
    if (s.closed || !s.guest) return gone('Your friend left.');
    const n = matchOf(s);
    if (n && s.match > m.match) {
      if (wantsRematch) return play(n);
      pending = n;
      ui.say(`u/${m.friend.n} started a rematch. Press Rematch to join.`);
    }
  };
  const failed = (e: unknown): void => {
    if (e instanceof ApiFailure && (e.code === 'not_found' || e.code === 'forbidden')) gone('The room has closed.');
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

  const rematch = (): void => {
    if (done) return;
    if (pending) return play(pending);
    if (m.you === 2) {
      wantsRematch = true;
      ui.say('Waiting for the host to start the rematch…');
      return;
    }
    ui.say('Starting…');
    void api.friendStart(m.code).then(
      (s) => {
        const n = matchOf(s);
        if (n) play(n);
        else gone('Your friend left.');
      },
      (e: unknown) => ui.say(e instanceof ApiFailure ? e.message : 'Network hiccup. Try again.'),
    );
  };
  const home = (): void => {
    finish();
    void api.friendLeave(m.code).catch(() => undefined);
    next.home();
  };
};
