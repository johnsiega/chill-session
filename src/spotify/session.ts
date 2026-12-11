// Tokens live in localStorage so you stay signed in on this browser. Storage is passed in for tests.
import { refreshTokens, type TokenResponse } from './auth';

export type Tokens = { access: string; refresh: string; expiresAt: number };
const KEY = 'chill-session.tokens';
export class SignedOut extends Error { constructor() { super('Signed out of Spotify'); } }

export function loadTokens(store: Storage = localStorage): Tokens | null {
  try {
    const t = JSON.parse(store.getItem(KEY) ?? 'null') as Tokens | null;
    return t?.access && t.refresh ? t : null;
  } catch { return null; }
}

export function saveTokens(t: TokenResponse, now: number, store: Storage = localStorage): Tokens {
  const saved = { access: t.access_token, refresh: t.refresh_token ?? loadTokens(store)?.refresh ?? '', expiresAt: now + t.expires_in * 1000 };
  store.setItem(KEY, JSON.stringify(saved));
  return saved;
}

export const signOut = (store: Storage = localStorage) => store.removeItem(KEY);

export function tokenSource(store: Storage, clientId: string, fetchFn: typeof fetch = fetch, now = Date.now) {
  let pending: Promise<string> | null = null;
  const refresh = () => (pending ??= (async () => {
    const t = loadTokens(store);
    if (!t) throw new SignedOut();
    try {
      return saveTokens(await refreshTokens({ clientId, refreshToken: t.refresh }, fetchFn), now(), store).access;
    } catch (e) {
      if (String(e).includes('invalid_grant')) { signOut(store); throw new SignedOut(); } // Spotify's 6-month limit, or access revoked
      throw e;
    }
  })().finally(() => { pending = null; }));
  return {
    refresh,
    async get() {
      const t = loadTokens(store);
      if (!t) throw new SignedOut();
      return t.expiresAt - 60_000 > now() ? t.access : refresh();
    },
  };
}

export function readCallback(url: URL, expectedState: string | null): string {
  const q = url.searchParams;
  if (q.get('error')) throw new Error(`Spotify sign-in failed: ${q.get('error')}`);
  if (!expectedState || q.get('state') !== expectedState) throw new Error('Spotify sign-in state did not match');
  const code = q.get('code');
  if (!code) throw new Error('Spotify sign-in returned no code');
  return code;
}
