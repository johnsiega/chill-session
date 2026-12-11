import { describe, it, expect, vi } from 'vitest';
import { createApi, type Api } from '../../src/spotify/api';
import { SignedOut } from '../../src/spotify/session';
import { messageFor } from '../../src/ui/messages';
import { loadRoom } from '../../src/data/load';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const tokens = (refresh: () => Promise<string> = vi.fn(async () => 't2')) => ({ get: vi.fn(async () => 't1'), refresh: vi.fn(refresh) });
const call = (f: ReturnType<typeof vi.fn>, n: number) => f.mock.calls[n] as unknown as [string, RequestInit];

describe('createApi', () => {
  it('sends the bearer token and returns null for 204', async () => {
    const fetchFn = vi.fn(async () => new Response(null, { status: 204 }));
    expect(await createApi(tokens(), fetchFn).get('/me/player/currently-playing')).toBeNull();
    expect(call(fetchFn, 0)[0]).toBe('https://api.spotify.com/v1/me/player/currently-playing');
    expect(new Headers(call(fetchFn, 0)[1].headers).get('authorization')).toBe('Bearer t1');
  });
  it('refreshes once on 401 and retries with the new token', async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce(new Response(null, { status: 401 })).mockResolvedValueOnce(json({ ok: 1 }));
    const t = tokens();
    expect(await createApi(t, fetchFn).get('/me')).toEqual({ ok: 1 });
    expect(t.refresh).toHaveBeenCalledTimes(1);
    expect(new Headers(call(fetchFn, 1)[1].headers).get('authorization')).toBe('Bearer t2');
  });
  it('follows next links to collect every page', async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce(json({ items: [1, 2], next: 'https://api.spotify.com/v1/artists/x/albums?offset=2' })).mockResolvedValueOnce(json({ items: [3], next: null }));
    expect(await createApi(tokens(), fetchFn).all('/artists/x/albums')).toEqual([1, 2, 3]);
    expect(call(fetchFn, 1)[0]).toBe('https://api.spotify.com/v1/artists/x/albums?offset=2');
  });
  it('sends PUT bodies as JSON', async () => {
    const fetchFn = vi.fn(async () => new Response(null, { status: 204 }));
    await createApi(tokens(), fetchFn).put('/me/player/play?device_id=d', { context_uri: 'spotify:album:a' });
    const [, init] = call(fetchFn, 0);
    expect(init.method).toBe('PUT');
    expect(new Headers(init.headers).get('content-type')).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual({ context_uri: 'spotify:album:a' });
  });
  it.each([
    [403, {}, 'invite-only'],
    [403, { error: { status: 403, message: 'Premium required', reason: 'PREMIUM_REQUIRED' } }, 'premium'],
    [429, { reason: 'QUOTA_EXCEEDED' }, 'quota'],
    [429, { error: { status: 429, reason: 'QUOTA_EXCEEDED' } }, 'quota'],
    [429, {}, 'failed'],
    [500, {}, 'failed'],
  ])('turns %i %j into %s', async (status, body, kind) => {
    const fetchFn = vi.fn(async () => json(body, status));
    await expect(createApi(tokens(), fetchFn).get('/me')).rejects.toMatchObject({ kind });
  });
  it('never calls a refused play command invite-only, which would sign you out', async () => {
    const fetchFn = vi.fn(async () => json({ error: { status: 403, message: 'Restriction violated', reason: 'UNKNOWN' } }, 403));
    await expect(createApi(tokens(), fetchFn).put('/me/player/play?device_id=d', {})).rejects.toMatchObject({ kind: 'failed' });
  });
  it('turns a network failure into failed', async () => {
    const fetchFn = vi.fn(async () => { throw new TypeError('offline'); });
    await expect(createApi(tokens(), fetchFn).get('/me')).rejects.toMatchObject({ kind: 'failed' });
    await expect(createApi(tokens(async () => { throw new TypeError('offline'); }), vi.fn(async () => new Response(null, { status: 401 }))).get('/me')).rejects.toMatchObject({ kind: 'failed' });
  });
  it('turns a refused refresh into signed-out', async () => {
    const fetchFn = vi.fn(async () => new Response(null, { status: 401 }));
    await expect(createApi(tokens(async () => { throw new SignedOut(); }), fetchFn).get('/me')).rejects.toMatchObject({ kind: 'signed-out' });
  });
});

describe('messageFor', () => {
  it('uses the spec’s wording', () => {
    expect(messageFor('invite-only')).toBe('This room is invite-only. Ask John to add your Spotify account.');
    expect(messageFor('premium')).toBe('Playing here needs Spotify Premium.');
    expect(messageFor('quota')).toBe("Spotify's limit for this app is used up. Try again later.");
    expect(messageFor('signed-out')).toBe('Sign in again.');
    expect(messageFor('demo')).toBe('Sign in with Spotify Premium to play.');
    expect(messageFor('failed')).toBe("Spotify didn't answer. Try again later.");
    expect(messageFor('unsupported')).toBe("This browser can't play Spotify.");
  });
});

describe('loadRoom', () => {
  it('asks for the profile, top 20 artists, top 50 songs and now playing, and builds a live room', async () => {
    const asked: string[] = [];
    const api = { get: async (p: string) => { asked.push(p); return p === '/me' ? { display_name: 'Ana' } : p.startsWith('/me/top') ? { items: [] } : null; }, all: async () => [], put: async () => {} } as unknown as Api;
    expect(await loadRoom(api)).toEqual({ owner: { displayName: 'Ana', isDemo: false }, kit: null, artists: [], albums: [], nowPlaying: null });
    expect(asked.sort()).toEqual(['/me', '/me/player/currently-playing', '/me/top/artists?limit=20&time_range=medium_term', '/me/top/tracks?limit=50&time_range=medium_term']);
  });
});
