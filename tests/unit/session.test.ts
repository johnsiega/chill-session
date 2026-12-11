import { describe, it, expect, vi } from 'vitest';
import { saveTokens, loadTokens, signOut, tokenSource, readCallback, SignedOut } from '../../src/spotify/session';

const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as Storage; };
const token = (over: Record<string, unknown> = {}) => ({ access_token: 'a1', token_type: 'Bearer', expires_in: 3600, refresh_token: 'r1', scope: '', ...over });

describe('saved tokens', () => {
  it('round-trip with the expiry as a time, and sign out clears them', () => {
    const s = memory();
    saveTokens(token(), 1000, s);
    expect(loadTokens(s)).toEqual({ access: 'a1', refresh: 'r1', expiresAt: 1000 + 3_600_000 });
    signOut(s);
    expect(loadTokens(s)).toBeNull();
  });
  it('keep the old refresh token when Spotify sends no new one', () => {
    const s = memory();
    saveTokens(token(), 0, s);
    saveTokens(token({ access_token: 'a2', refresh_token: undefined }), 0, s);
    expect(loadTokens(s)).toMatchObject({ access: 'a2', refresh: 'r1' });
  });
});

describe('tokenSource', () => {
  it('uses the saved token until a minute before it expires, then refreshes once', async () => {
    const s = memory(); saveTokens(token(), 0, s);
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(token({ access_token: 'a2', refresh_token: 'r2' }))));
    let now = 0;
    const src = tokenSource(s, 'cid', fetchFn, () => now);
    expect(await src.get()).toBe('a1');
    now = 3_600_000 - 59_000;
    expect(await Promise.all([src.get(), src.get()])).toEqual(['a2', 'a2']);
    expect(loadTokens(s)).toMatchObject({ access: 'a2', refresh: 'r2' });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
  it('signs out and throws SignedOut when Spotify refuses the refresh token', async () => {
    const s = memory(); saveTokens(token(), 0, s);
    const fetchFn = vi.fn(async () => new Response('{"error":"invalid_grant"}', { status: 400 }));
    await expect(tokenSource(s, 'cid', fetchFn, () => 0).refresh()).rejects.toBeInstanceOf(SignedOut);
    expect(loadTokens(s)).toBeNull();
  });
  it('throws SignedOut when nobody is signed in', async () => {
    await expect(tokenSource(memory(), 'cid', vi.fn(), () => 0).get()).rejects.toBeInstanceOf(SignedOut);
  });
});

describe('readCallback', () => {
  it('returns the code when the state matches', () => {
    expect(readCallback(new URL('http://x/callback?code=c1&state=s1'), 's1')).toBe('c1');
  });
  it('refuses a wrong or missing state, a missing code, or an error', () => {
    expect(() => readCallback(new URL('http://x/callback?code=c1&state=bad'), 's1')).toThrow();
    expect(() => readCallback(new URL('http://x/callback?code=c1&state=s1'), null)).toThrow();
    expect(() => readCallback(new URL('http://x/callback?state=s1'), 's1')).toThrow();
    expect(() => readCallback(new URL('http://x/callback?error=access_denied&state=s1'), 's1')).toThrow(/access_denied/);
  });
});
