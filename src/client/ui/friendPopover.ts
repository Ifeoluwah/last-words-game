import { PRIVATE } from '../../shared/privateRoom.ts';
import type { PrivateStatus } from '../../shared/privateRoom.ts';
import { ApiFailure, api } from '../api.ts';
import { matchOf } from '../friend.ts';
import type { FriendMatch } from '../friend.ts';
import { button, h, hn, overlay } from './dom.ts';
import { leftView, lobbyView } from './friendLobby.ts';
import { codeInput, codeTiles } from './friendParts.ts';
import { icon } from './icons.ts';

export type FriendHandlers = {
  /** Both players are in and the host pressed START: play the match. */
  onStart: (m: FriendMatch) => void;
  /** "Friend didn't join" -> Play solo. */
  onSolo: () => void;
};

type Tab = 'create' | 'join';

const messageOf = (e: unknown): string => (e instanceof ApiFailure ? e.message : 'Network hiccup. Try again.');

/**
 * "Play with a friend" (Beta): Create shows a code and waits for the friend (1/2); Join takes a code in four boxes.
 * With both in, the lobby shows both snakes, the host's Co-op | Rivalry switch and START. The room is polled once a
 * second; closing the popover leaves the room. Sits at the top of the visible area so a phone keyboard never hides it.
 * `from`: reopen straight into the lobby of a room you are in (after Rematch); the tabs are hidden then.
 */
export const openFriend = (hd: FriendHandlers, from: PrivateStatus | null = null, startTab: Tab = 'create'): void => {
  const back = h('div', 'skin-modal friend-modal');
  const box = h('div', 'tcard friend-box');
  const body = h('div', 'fr-body');
  const note = h('div', 'fr-note');
  let tab: Tab = startTab;
  let status: PrivateStatus | null = null;
  let shown = '';
  /** When the code you are waiting with expires (ms, this device's clock, set from the server's seconds left). */
  let deadline = 0;
  /** The waiting screen's countdown and its "New code" button (null when that screen is not up). */
  let expiry: { text: HTMLElement; renew: HTMLButtonElement } | null = null;
  let closed = false;
  let started = false;
  let failed = false;
  /** Matches this room had already played when the popover opened: a higher number means the host pressed START. */
  const since = from?.match ?? 0;

  const fitViewport = (): void => {
    const vv = window.visualViewport;
    if (!vv) return;
    back.style.top = `${vv.offsetTop}px`;
    back.style.height = `${vv.height}px`;
    back.style.bottom = 'auto';
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') close(true);
  };
  const poller = window.setInterval(() => poll(), PRIVATE.pollMs);
  const clock = window.setInterval(() => countdown(), 250);
  const close = (leave: boolean): void => {
    if (closed) return;
    closed = true;
    window.clearInterval(poller);
    window.clearInterval(clock);
    window.removeEventListener('keydown', onKey);
    window.visualViewport?.removeEventListener('resize', fitViewport);
    window.visualViewport?.removeEventListener('scroll', fitViewport);
    back.remove();
    if (leave && status && !started) void api.friendLeave(status.code).catch(() => undefined);
  };
  const start = (m: FriendMatch): void => {
    started = true;
    close(false);
    hd.onStart(m);
  };
  const say = (text: string): void => {
    note.textContent = text;
  };

  /** Show what the room is doing; the DOM is rebuilt only when that changes. */
  const apply = (s: PrivateStatus): void => {
    if (closed) return;
    if (s.closed) {
      status = null;
      if (since > 0) return friendLeft(s.host.n);
      say('The host closed the room.');
      return render('join');
    }
    status = s;
    // Back in the lobby after a match: your friend leaving ends the room for you.
    if (since > 0 && !s.guest) return friendLeft(from?.you === 1 ? (from.guest?.n ?? 'friend') : s.host.n);
    if (s.expiresIn !== null) deadline = Date.now() + s.expiresIn * 1000;
    const m = matchOf(s);
    if (m && s.match > since) return start(m);
    // The code ran out with nobody in: only now is it "Friend didn't join".
    if (!m && s.expiresIn === 0) return didntJoin();
    const key = JSON.stringify([s.you, s.guest, s.mode, s.back]);
    if (key === shown) return;
    shown = key;
    if (m) lobby(s);
    else waiting(s);
  };

  const poll = (): void => {
    if (!status || failed || closed) return;
    void api.friendStatus(status.code).then(apply, () => undefined);
  };

  /** "Code expires in 4:32", and "New code" in the last renewSeconds. At 0:00 the code has expired. */
  const countdown = (): void => {
    if (!expiry || closed || failed) return;
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (left === 0) return didntJoin();
    expiry.text.textContent = `Code expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    expiry.text.classList.toggle('soon', left <= PRIVATE.renewSeconds);
    expiry.renew.hidden = left > PRIVATE.renewSeconds;
  };

  /** A fresh code in place of the old one, without leaving the popover. */
  const renew = (): void => {
    const old = status?.code;
    status = null;
    shown = '';
    expiry = null;
    if (old) void api.friendLeave(old).catch(() => undefined);
    create();
  };

  const waiting = (s: PrivateStatus): void => {
    const text = h('span', 'fr-expiry');
    const again = button('New code', 'fr-renew', renew);
    again.hidden = true;
    expiry = { text, renew: again };
    body.replaceChildren(
      h('div', 'fr-label', 'Send this code to a friend'),
      codeTiles(s.code),
      hn('div', 'fr-status', h('span', 'fr-dot'), 'Waiting for friend… 1/2'),
      hn('div', 'fr-expiry-row', text, again),
    );
    countdown();
  };

  const didntJoin = (): void => {
    if (failed) return;
    failed = true;
    expiry = null;
    const code = status?.code;
    status = null;
    if (code) void api.friendLeave(code).catch(() => undefined);
    const solo = button('Play solo', 'btn fr-primary', () => {
      close(false);
      hd.onSolo();
    });
    const cancel = button('Cancel', 'btn fr-secondary', () => close(false));
    body.replaceChildren(h('div', 'fr-title', "Friend didn't join"), h('div', 'fr-label', 'The code has expired. Make a new one any time.'), hn('div', 'fr-actions', solo, cancel));
  };

  const lobby = (s: PrivateStatus): void => {
    expiry = null;
    body.replaceChildren(
      ...lobbyView(s, {
        pickMode: (mode) => void api.friendMode(s.code, mode).then(apply, (e: unknown) => say(messageOf(e))),
        start: () => {
          say('');
          void api.friendStart(s.code).then(apply, (e: unknown) => say(messageOf(e)));
        },
      }),
    );
  };

  /** Your friend left the room after a match: Play solo or Home (closing the popover; the title screen is behind it). */
  const friendLeft = (name: string): void => {
    if (failed) return;
    failed = true;
    const code = status?.code;
    status = null;
    if (code) void api.friendLeave(code).catch(() => undefined);
    say('');
    body.replaceChildren(
      ...leftView(name, {
        solo: () => {
          close(false);
          hd.onSolo();
        },
        home: () => close(false),
      }),
    );
  };

  const create = (): void => {
    body.replaceChildren(hn('div', 'fr-status', h('span', 'fr-dot'), 'Making a code…'));
    void api.friendCreate().then(apply, (e: unknown) => {
      body.replaceChildren();
      say(messageOf(e));
    });
  };

  const join = (): void => {
    const input = codeInput((code) => {
      say('Joining…');
      void api.friendJoin(code).then(
        (s) => {
          say('');
          apply(s);
        },
        (e: unknown) => {
          say(messageOf(e));
          input.clear();
        },
      );
    });
    body.replaceChildren(h('div', 'fr-label', "Type your friend's code"), input.el);
    window.setTimeout(() => input.focus(), 50);
  };

  const tabs = h('div', 'mode-seg fr-tabs');
  const render = (t: Tab): void => {
    // Leaving a room you made (still waiting) when you switch to Join.
    if (t !== tab && status && status.you === 1 && !status.guest) void api.friendLeave(status.code).catch(() => undefined);
    if (t !== tab) {
      status = null;
      say('');
    }
    tab = t;
    shown = '';
    expiry = null;
    failed = false;
    for (const b of tabs.children) b.classList.toggle('on', b.getAttribute('data-tab') === t);
    if (t === 'create') create();
    else join();
  };
  for (const t of ['create', 'join'] as const) {
    const b = button(t === 'create' ? 'Create' : 'Join', 'mode-opt', () => render(t));
    b.setAttribute('data-tab', t);
    tabs.append(b);
  }

  const x = hn('button', 'help-close', icon('close', 18));
  x.type = 'button';
  x.setAttribute('aria-label', 'Close');
  x.addEventListener('click', () => close(true));
  const title = hn('div', 'fr-head-title', h('span', 'panel-title', 'PLAY WITH A FRIEND'), h('span', 'beta-pill', 'BETA'));
  box.append(hn('div', 'help-head', title, x), tabs, body, note);
  box.addEventListener('click', (e) => e.stopPropagation());
  back.addEventListener('click', () => close(true));
  back.append(box);
  overlay().append(back);
  window.addEventListener('keydown', onKey);
  window.visualViewport?.addEventListener('resize', fitViewport);
  window.visualViewport?.addEventListener('scroll', fitViewport);
  fitViewport();
  if (from) {
    tabs.hidden = true;
    apply(from);
  } else render(startTab);
};
