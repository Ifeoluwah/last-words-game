import type { ApiError } from '../../shared/api.ts';

/** What a core function hands back to its route: a value, or the status and error to send. */
export type Result<T> = { ok: true; value: T } | { ok: false; status: 400 | 401 | 403 | 404 | 429; error: ApiError };

/** Who is acting. `userId` is read from Devvit `context`, never from the client. */
export type Actor = { userId: string | undefined; username: string };
