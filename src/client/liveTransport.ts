import { connectRealtime, disconnectRealtime } from '@devvit/web/client';

export type Channel = { close: () => void };

/** On a local test server the "realtime channel" is a server-sent-events stream; on Reddit it is Devvit realtime. */
const LOCAL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

/**
 * Listen to one channel. `onUp` / `onDown` report the connection coming and going. Never throws: if it cannot
 * connect it simply reports nothing and the caller's watchdog turns live play off.
 */
export const openChannel = (channel: string, onMessage: (data: unknown) => void, onUp: () => void, onDown: () => void): Channel => {
  try {
    if (LOCAL) {
      const es = new EventSource(`/api/live/stream?channel=${encodeURIComponent(channel)}`);
      es.onopen = onUp;
      es.onerror = onDown;
      es.onmessage = (e: MessageEvent<string>) => {
        try {
          onMessage(JSON.parse(e.data));
        } catch {
          // A garbled message is just dropped.
        }
      };
      return { close: () => es.close() };
    }
    connectRealtime({
      channel,
      onConnect: onUp,
      onDisconnect: onDown,
      onMessage: (data) => onMessage(data),
    });
    return {
      close: () => {
        try {
          disconnectRealtime(channel);
        } catch {
          // Already gone.
        }
      },
    };
  } catch {
    return { close: () => undefined };
  }
};
