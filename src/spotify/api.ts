import { SignedOut } from './session';

const BASE = 'https://api.spotify.com/v1';
export type ApiErrorKind = 'invite-only' | 'premium' | 'quota' | 'signed-out' | 'failed';
export class ApiError extends Error {
  constructor(readonly kind: ApiErrorKind, readonly status = 0) { super(`Spotify request failed: ${kind} (${status})`); }
}
export type Tokens = { get(): Promise<string>; refresh(): Promise<string> };
export type Api = { get<T>(path: string): Promise<T | null>; all<T>(path: string): Promise<T[]>; put(path: string, body: unknown): Promise<void> };

export function createApi(tokens: Tokens, fetchFn: typeof fetch = fetch): Api {
  const request = async (method: string, path: string, body?: unknown): Promise<unknown> => {
    const url = path.startsWith('https://') ? path : BASE + path;
    let res!: Response;
    for (const fresh of [false, true]) {
      let token: string;
      try { token = await (fresh ? tokens.refresh() : tokens.get()); }
      catch (e) { throw new ApiError(e instanceof SignedOut ? 'signed-out' : 'failed', e instanceof SignedOut ? 401 : 0); }
      const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      try { res = await fetchFn(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }); }
      catch { throw new ApiError('failed'); } // offline, or the request was blocked
      if (res.status !== 401) break;
    }
    if (res.status === 204) return null;
    if (res.ok) { const text = await res.text(); return text ? JSON.parse(text) : null; }
    const err = (await res.json().catch(() => ({}))) as { reason?: string; error?: { reason?: string } };
    const reason = err.reason ?? err.error?.reason;
    if (res.status === 401) throw new ApiError('signed-out', 401);
    if (res.status === 403) {
      if (reason === 'PREMIUM_REQUIRED') throw new ApiError('premium', 403);
      // Dev-mode apps answer 403 to accounts not on the list, but a player command is also refused per song or device.
      throw new ApiError(url.includes('/me/player/') ? 'failed' : 'invite-only', 403);
    }
    if (res.status === 429 && reason === 'QUOTA_EXCEEDED') throw new ApiError('quota', 429);
    // shortcut: a plain rate limit (429 without QUOTA_EXCEEDED) is reported, not retried; add Retry-After handling if it happens in use.
    throw new ApiError('failed', res.status);
  };
  return {
    get: <T,>(path: string) => request('GET', path) as Promise<T | null>,
    async all<T>(path: string) {
      const out: T[] = [];
      for (let next: string | null = path; next; ) {
        const page = (await request('GET', next)) as { items: T[]; next: string | null } | null;
        out.push(...(page?.items ?? []));
        next = page?.next ?? null;
      }
      return out;
    },
    put: async (path, body) => { await request('PUT', path, body); },
  };
}
