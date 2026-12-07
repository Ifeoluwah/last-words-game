import type { PrivateMode, PrivateStatus } from '../../shared/privateRoom.ts';
import { button, h, hn } from './dom.ts';
import { modeLine, modeSwitch, playerRow } from './friendParts.ts';

type LobbyActions = { pickMode: (m: PrivateMode) => void; start: () => void };

/**
 * The room's lobby: both players with their snakes, the Co-op | Rivalry switch (the host's; the friend sees it change
 * live) and START for the host. After a match, someone who has not pressed Rematch yet shows as "DECIDING", and START
 * waits for them.
 */
export const lobbyView = (s: PrivateStatus, act: LobbyActions): HTMLElement[] => {
  const host = s.you === 1;
  const theirs = host ? 2 : 1;
  const partner = host ? s.guest : s.host;
  const partnerBack = s.back[theirs];
  const tag = (base: string, slot: 1 | 2): string => (s.back[slot] ? base : 'DECIDING…');
  const rows = hn('div', 'fr-players', playerRow(s.host, tag(host ? 'YOU · HOST' : 'HOST', 1), !s.back[1]), playerRow(s.guest, tag(host ? 'FRIEND' : 'YOU', 2), !s.back[2]));
  const pick = modeSwitch(s.mode, host, act.pickMode);
  const waitLine = (text: string): HTMLElement => hn('div', 'fr-status', h('span', 'fr-dot'), text);
  let go: HTMLElement;
  if (host) {
    const b = button('START', 'play-btn small fr-start', act.start);
    b.disabled = !partnerBack;
    go = partnerBack ? b : hn('div', 'fr-start-wrap', b, waitLine(`Waiting for u/${partner?.n ?? 'friend'} to come back…`));
  } else {
    go = waitLine(partnerBack ? 'Waiting for host to start…' : `Waiting for u/${partner?.n ?? 'host'} to come back…`);
  }
  return [rows, pick, h('div', 'fr-label', modeLine(s.mode)), go];
};

/** Your friend left the room (after a match): play on alone, or go home. */
export const leftView = (name: string, act: { solo: () => void; home: () => void }): HTMLElement[] => [
  h('div', 'fr-title', 'Friend left'),
  h('div', 'fr-label', `u/${name} left the room.`),
  hn('div', 'fr-actions', button('Play solo', 'btn fr-primary', act.solo), button('Home', 'btn fr-secondary', act.home)),
];
