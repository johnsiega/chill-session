# Artist Panel, ASCII Player and Sign-in: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to run this plan inline, one task at a time. Steps use checkbox (`- [ ]`) syntax. John approves every red test before it's implemented, and the gate. Don't use subagent-driven mode: the per-test approval loop is John's.

**Goal:** Signing in turns the room into your live room. Clicking an artist slides the room left, fills a red typed album box with their albums and singles, and a typed ASCII player plays the song you pick in the browser (Premium).

**Architecture:**
- Pure modules turn Spotify's answers into our types (`data/live`) and handle tokens (`spotify/session`) and requests (`spotify/api`). All three are unit-tested with fakes.
- The UI gets a `Source` (releases, tracks and playback), so the demo room and the live room share one room, panel and player.
- Playback wraps Spotify's Web Playback SDK. Browser tests replace Spotify entirely: sign-in, the Web API, and a fake SDK script.

**Tech Stack:** Vite, TypeScript, Vitest, Playwright, axe. No new npm dependency. At runtime the page loads Spotify's own SDK script.

**Spec:** `docs/superpowers/specs/2026-12-11-artist-panel-and-player-design.md`.

## Global Constraints

- **Covers** are unaltered and square, with 4 px corners (8 px at `min-width: 1024px`) as seen on screen, and nothing is drawn over them.
  - In the album box a cover is a button that loads the release into the player. The release name under it is the link to Spotify, which keeps the link-back.
  - Everywhere else a cover sits inside an `<a>` to Spotify.
- Names come from Spotify exactly as returned.
- **The player** shows the Spotify logo (at least 70 px wide), links its album and artist names to Spotify, and uses `#191414` as its background. Its only controls are play/pause and clicking a song. Its progress bar is display-only.
- **Motion** never follows the song's beat or position. The room dances at 100 BPM while something plays, and a pause button stops it.
- **Colours:** black `#000000`, white `#FFFFFF`, red `#FF3B30` (album box frame and headings only), `#191414` (player only), and dim `#999999`.
- **Frames** are real typed characters (`+=#`, `|`, `-`), never CSS borders pretending to be text.
- **Tests:**
  - Unit tests never touch the network.
  - Browser tests stub every Spotify host.
  - Only Task 9 contacts real Spotify, with John signing in himself. Claude never types his login.
- **Never** read or commit `.env`. No OpenRouter spend. No new npm dependency.
- **Messages:** the spec's wording, plus two additions: "Spotify didn't answer. Try again later." for any other failure, and "This browser can't play Spotify." when the SDK can't start.
- **Commits** end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## File map

| File | Does |
|---|---|
| `src/data/types.ts` | Adds `Release` and `Track` |
| `src/data/live.ts` | Spotify JSON → `Artist[]`, top `Album[]`, `NowPlaying`, `Release[]`, `Track[]` (pure) |
| `src/data/load.ts` | `loadRoom(api)`: the four requests that build a live `RoomModel` |
| `src/spotify/auth.ts` | Six scopes; adds `refreshTokens` |
| `src/spotify/session.ts` | Saved tokens, `tokenSource` (refresh, `SignedOut`), `readCallback` (pure, storage passed in) |
| `src/spotify/signin.ts` | Browser glue: `startSignIn`, `finishSignIn` |
| `src/spotify/api.ts` | `createApi`: bearer token, refresh on 401, pages, errors → `ApiError` kinds |
| `src/spotify/playback.ts` | Web Playback SDK wrapper → `Playback` |
| `src/ui/messages.ts` | Problem → the user's sentence |
| `src/ui/typed.ts` | `frame`, `bar`, `clock` (pure); `attachFrame` (DOM) |
| `src/ui/source.ts` | `Source`, `Playback`, `PlayState` types |
| `src/ui/room.ts` | Was `demo.ts`. The room, its column, the bar (pause, sign out), the now-playing line |
| `src/ui/inventory.ts` | The list and fan hit areas. They call `open(artist)`; no more card dialog |
| `src/ui/panel.ts` | The side: close, album box, player; slide, Escape, focus |
| `src/ui/player.ts` | The ASCII player |
| `src/ui/live.ts` | `mountLive`: load, mount, poll now playing every 15 s, redirect on sign-out |
| `src/ui/landing.ts` | Connect Spotify is live; messages; "Open your room" when signed in |
| `src/demo/source.ts`, `src/demo/discography.json` | Demo releases and songs, no playback |
| `src/dev/saveDemo.ts` | DEV-only `/save-demo`: builds `discography.json` while John is signed in |
| `src/main.ts` | Routes: `/callback`, `?room=me`, `?room=demo`, DEV `/save-demo`, landing |
| Deleted | `src/dev/checks.ts` (Phase 0 probe), the Spotify embed, the artist card dialog |
| `tests/e2e/spotify.ts` | `stubSpotify(page, options)`: fixtures, the token endpoint, the API, the authorize redirect, a fake SDK |

## Interfaces (names every task relies on)

```ts
// src/data/types.ts (added)
export type Release = { id: string; name: string; kind: 'album' | 'single'; releaseDate: string; imageUrl: string; spotifyUrl: string; uri: string; artists: { name: string; spotifyUrl: string }[] };
export type Track = { id: string; name: string; number: number; durationMs: number; uri: string; spotifyUrl: string };

// src/spotify/api.ts
export type ApiErrorKind = 'invite-only' | 'premium' | 'quota' | 'signed-out' | 'failed';
export class ApiError extends Error { readonly kind: ApiErrorKind; readonly status: number }
export type Api = { get<T>(path: string): Promise<T | null>; all<T>(path: string): Promise<T[]>; put(path: string, body: unknown): Promise<void> };

// src/ui/messages.ts
export type Problem = ApiErrorKind | 'unsupported' | 'demo';

// src/ui/source.ts
export type PlayState = { trackUri: string; trackName: string; paused: boolean; position: number; duration: number };
export type Playback = { play(release: Release, track: Track): Promise<void>; toggle(): Promise<void>; onState(f: (s: PlayState | null) => void): void; onProblem(f: (p: Problem) => void): void };
export type Source = { releases(artist: Artist): Promise<Release[]>; tracks(release: Release): Promise<Track[]>; playback: Playback | null; signOut?: () => void };

// src/ui/room.ts
export type Rug = { trackName: string; isPlaying: boolean } | null;
export async function mountRoom(el: HTMLElement, model: RoomModel, source: Source): Promise<{ setNowPlaying(r: Rug): void }>;
```

---

### Task 0: Re-check Spotify (no code)

**Result (December 11):**
- Artist albums return at most **10 per page** (default 5), so the code asks for `limit=10`. Album tracks and top items allow 50.
- `PUT /me/player/play` takes `context_uri`, `offset.uri` and `device_id` as planned. The March changelog only restored `external_ids`.
- The current SDK pages name the `streaming` scope but no longer list `user-read-email` and `user-read-private`. The plan keeps all three; Task 10 shows whether playback works.

Spotify changed its developer rules twice this year, so confirm the facts this plan depends on before building on them.

- [ ] **Step 1:** Read these, in the browser pane:
  - the Web Playback SDK reference: `Spotify.Player`, the `ready`, `account_error`, `authentication_error`, `initialization_error`, `playback_error` and `player_state_changed` events, `activateElement` and `togglePlay`;
  - the February and March 2026 Web API changelogs;
  - the references for Get User's Top Items (the maximum `limit`), Get Artist's Albums (`include_groups`, `album_type`) and Start/Resume Playback (`context_uri`, `offset.uri`, `device_id`).
- [ ] **Step 2:** If anything differs from this plan, fix the plan and spec §8 first, and tell John.
  - If `/me/top/tracks` caps `limit` below 50, `loadRoom` uses `api.all` with that limit and keeps the first 50.
- [ ] **Step 3:** Ask John to tick **Web Playback SDK** under "APIs used" for the Chill Session app in the Spotify dashboard, next to Web API. He does this himself.

---

### Task 1: Spotify data → our types

**Files:**
- Modify: `src/data/types.ts`
- Create: `src/data/live.ts`, `tests/unit/live.test.ts`

- [ ] **Step 1: Write the failing test** `tests/unit/live.test.ts`

```ts
import { describe, it, expect } from 'vitest';
import { toArtists, rankAlbums, toNowPlaying, toReleases, toTracks, type SAlbum, type STrack, type SArtist } from '../../src/data/live';

const ref = (id: string, name = id) => ({ id, name, external_urls: { spotify: `https://open.spotify.com/artist/${id}` } });
const album = (id: string, over: Partial<SAlbum> = {}): SAlbum => ({ id, name: `Album ${id}`, album_type: 'album', release_date: '2020-01-01', images: [{ url: `https://i.scdn.co/image/${id}` }], external_urls: { spotify: `https://open.spotify.com/album/${id}` }, uri: `spotify:album:${id}`, artists: [ref('a1', 'One')], ...over });
const track = (id: string, al?: SAlbum, artistIds = ['a1']): STrack => ({ id, name: `Track ${id}`, track_number: 1, duration_ms: 1000, uri: `spotify:track:${id}`, external_urls: { spotify: `https://open.spotify.com/track/${id}` }, artists: artistIds.map((a) => ref(a)), ...(al ? { album: al } : {}) });
const artist = (id: string): SArtist => ({ ...ref(id, `Artist ${id}`), genres: ['g'], images: [{ url: `https://i.scdn.co/image/${id}` }] });

describe('toArtists', () => {
  it('keeps the first 5 in rank order, with each artist’s names from the top tracks', () => {
    const al = album('X');
    const out = toArtists(['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map(artist), [track('1', al, ['a2']), track('2', al, ['a1', 'a2'])]);
    expect(out.map((a) => [a.id, a.rank])).toEqual([['a1', 1], ['a2', 2], ['a3', 3], ['a4', 4], ['a5', 5]]);
    expect(out[1].topTrackNames).toEqual(['Track 1', 'Track 2']);
    expect(out[0]).toMatchObject({ name: 'Artist a1', genres: ['g'], imageUrl: 'https://i.scdn.co/image/a1', spotifyUrl: 'https://open.spotify.com/artist/a1' });
  });
});

describe('rankAlbums', () => {
  it('ranks albums by how many top tracks they hold, then by best track rank, and keeps 3', () => {
    const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((x) => album(x));
    const top = [track('1', b), track('2', a), track('3', a), track('4', c), track('5', b), track('6', d)];
    expect(rankAlbums(top).map((x) => [x.id, x.trackCount, x.bestRank])).toEqual([['B', 2, 1], ['A', 2, 2], ['C', 1, 4]]);
    expect(rankAlbums(top)[0]).toEqual({ id: 'B', name: 'Album B', artistNames: ['One'], imageUrl: 'https://i.scdn.co/image/B', spotifyUrl: 'https://open.spotify.com/album/B', trackCount: 2, bestRank: 1 });
  });
  it('skips albums without a cover', () => {
    expect(rankAlbums([track('1', album('A', { images: [] }))])).toEqual([]);
  });
});

describe('toNowPlaying', () => {
  it('is null when nothing plays or the item is not a track', () => {
    expect(toNowPlaying(null)).toBeNull();
    expect(toNowPlaying({ is_playing: false, item: null })).toBeNull();
    expect(toNowPlaying({ is_playing: true, item: track('ep') })).toBeNull();
  });
  it('maps the song, its artists and its album', () => {
    expect(toNowPlaying({ is_playing: true, item: track('1', album('A')) })).toEqual({
      trackName: 'Track 1', artistNames: ['a1'], isPlaying: true,
      album: { name: 'Album A', imageUrl: 'https://i.scdn.co/image/A', spotifyUrl: 'https://open.spotify.com/album/A' },
    });
  });
});

describe('toReleases', () => {
  it('lists albums then singles, each newest first, without other types, duplicates or coverless releases', () => {
    const items = [album('s1', { album_type: 'single', release_date: '2019' }), album('a1', { release_date: '2012-10-22' }), album('c1', { album_type: 'compilation' }),
      album('a2', { release_date: '2017-04-14' }), album('s2', { album_type: 'single', release_date: '2024-05-01' }), album('a2', { release_date: '2017-04-14' }), album('n1', { images: [] })];
    expect(toReleases(items).map((r) => [r.id, r.kind])).toEqual([['a2', 'album'], ['a1', 'album'], ['s2', 'single'], ['s1', 'single']]);
  });
  it('keeps what the player and the links need', () => {
    expect(toReleases([album('a1')])[0]).toEqual({ id: 'a1', name: 'Album a1', kind: 'album', releaseDate: '2020-01-01', imageUrl: 'https://i.scdn.co/image/a1', spotifyUrl: 'https://open.spotify.com/album/a1', uri: 'spotify:album:a1', artists: [{ name: 'One', spotifyUrl: 'https://open.spotify.com/artist/a1' }] });
  });
});

describe('toTracks', () => {
  it('maps songs in order', () => {
    expect(toTracks([track('t1')])).toEqual([{ id: 't1', name: 'Track t1', number: 1, durationMs: 1000, uri: 'spotify:track:t1', spotifyUrl: 'https://open.spotify.com/track/t1' }]);
  });
});
```

- [ ] **Step 2: Run it and show it failing.** Run `npx vitest run tests/unit/live.test.ts`. Expected: FAIL, because `src/data/live` doesn't exist. **Stop for John's OK on the red test.**
- [ ] **Step 3: Implement.** Append to `src/data/types.ts`:

```ts
export type Release = { id: string; name: string; kind: 'album' | 'single'; releaseDate: string; imageUrl: string; spotifyUrl: string; uri: string; artists: { name: string; spotifyUrl: string }[] };
export type Track = { id: string; name: string; number: number; durationMs: number; uri: string; spotifyUrl: string };
```

Create `src/data/live.ts`:

```ts
// Spotify's JSON stops here: everything after this uses our own types.
import type { Album, Artist, NowPlaying, Release, Track } from './types';

type Link = { external_urls: { spotify: string } };
export type SArtistRef = Link & { id: string; name: string };
export type SArtist = SArtistRef & { genres?: string[]; images?: { url: string }[] };
export type SAlbum = Link & { id: string; name: string; album_type: string; release_date: string; images: { url: string }[]; uri: string; artists: SArtistRef[] };
export type STrack = Link & { id: string; name: string; track_number: number; duration_ms: number; uri: string; artists: SArtistRef[]; album?: SAlbum };
export type SNowPlaying = { is_playing: boolean; item: STrack | null } | null;

export function toArtists(items: SArtist[], top: STrack[]): Artist[] {
  return items.slice(0, 5).map((a, i) => ({
    id: a.id, name: a.name, genres: a.genres ?? [], rank: (i + 1) as Artist['rank'],
    imageUrl: a.images?.[0]?.url, spotifyUrl: a.external_urls.spotify,
    topTrackNames: top.filter((t) => t.artists.some((x) => x.id === a.id)).map((t) => t.name),
  }));
}

export function rankAlbums(top: STrack[], keep = 3): Album[] {
  const seen = new Map<string, Album>();
  top.forEach((t, i) => {
    const al = t.album;
    if (!al?.images[0]) return;
    const known = seen.get(al.id);
    if (known) known.trackCount++;
    else seen.set(al.id, { id: al.id, name: al.name, artistNames: al.artists.map((x) => x.name), imageUrl: al.images[0].url, spotifyUrl: al.external_urls.spotify, trackCount: 1, bestRank: i + 1 });
  });
  return [...seen.values()].sort((a, b) => b.trackCount - a.trackCount || a.bestRank - b.bestRank).slice(0, keep);
}

export function toNowPlaying(body: SNowPlaying): NowPlaying | null {
  const t = body?.item;
  if (!body || !t?.album) return null; // nothing playing, or a podcast episode
  return { trackName: t.name, artistNames: t.artists.map((a) => a.name), album: { name: t.album.name, imageUrl: t.album.images[0]?.url ?? '', spotifyUrl: t.album.external_urls.spotify }, isPlaying: body.is_playing };
}

const ORDER = { album: 0, single: 1 } as const;

export function toReleases(items: SAlbum[]): Release[] {
  const byId = new Map<string, Release>();
  for (const a of items) {
    if ((a.album_type !== 'album' && a.album_type !== 'single') || !a.images[0] || byId.has(a.id)) continue;
    byId.set(a.id, { id: a.id, name: a.name, kind: a.album_type, releaseDate: a.release_date, imageUrl: a.images[0].url, spotifyUrl: a.external_urls.spotify, uri: a.uri, artists: a.artists.map((x) => ({ name: x.name, spotifyUrl: x.external_urls.spotify })) });
  }
  // release_date is YYYY, YYYY-MM or YYYY-MM-DD, so text order is date order
  return [...byId.values()].sort((x, y) => ORDER[x.kind] - ORDER[y.kind] || y.releaseDate.localeCompare(x.releaseDate));
}

export const toTracks = (items: STrack[]): Track[] =>
  items.map((t) => ({ id: t.id, name: t.name, number: t.track_number, durationMs: t.duration_ms, uri: t.uri, spotifyUrl: t.external_urls.spotify }));
```

- [ ] **Step 4: Run.** `npx tsc --noEmit -p .` and `npx vitest run`. Expected: all pass.
- [ ] **Step 5: Commit:** `git add src/data tests/unit/live.test.ts`, then `git commit -m "feat: turn Spotify answers into room data"`.

---

### Task 2: Tokens and staying signed in

**Files:**
- Modify: `src/spotify/auth.ts`, `tests/unit/pkce.test.ts`
- Create: `src/spotify/session.ts`, `tests/unit/session.test.ts`

- [ ] **Step 1: Write the failing tests.**
  - In `tests/unit/pkce.test.ts`:
    - rename the `authorizeUrl` test to "asks Spotify for a PKCE code with exactly our six scopes", and change its expected `scope` to `'user-top-read user-read-currently-playing streaming user-read-email user-read-private user-modify-playback-state'`;
    - add `refreshTokens` to the import;
    - append:

```ts
describe('refreshTokens', () => {
  it('posts the refresh token with the client id and no secret', async () => {
    const fetchFn = vi.fn(async () => new Response('{"access_token":"t2","token_type":"Bearer","expires_in":3600,"scope":""}'));
    await refreshTokens({ clientId: 'cid', refreshToken: 'r1' }, fetchFn);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://accounts.spotify.com/api/token');
    expect(new Headers(init.headers).has('authorization')).toBe(false);
    expect(Object.fromEntries(new URLSearchParams(String(init.body)))).toEqual({ grant_type: 'refresh_token', refresh_token: 'r1', client_id: 'cid' });
  });
  it('reports invalid_grant, so the app can ask for sign-in again', async () => {
    const fetchFn = vi.fn(async () => new Response('{"error":"invalid_grant"}', { status: 400 }));
    await expect(refreshTokens({ clientId: 'cid', refreshToken: 'r1' }, fetchFn)).rejects.toThrow(/invalid_grant/);
  });
});
```

Create `tests/unit/session.test.ts`:

```ts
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
```

- [ ] **Step 2: Run them and show them failing.** Run `npx vitest run tests/unit/pkce.test.ts tests/unit/session.test.ts`. Expected: the scopes test fails, `refreshTokens` is missing, and `session` doesn't exist. **Stop for John's OK on the red tests.**
- [ ] **Step 3: Implement.**

In `src/spotify/auth.ts`:
- change `SCOPES` to `['user-top-read', 'user-read-currently-playing', 'streaming', 'user-read-email', 'user-read-private', 'user-modify-playback-state'] as const` (`streaming`, `user-read-email` and `user-read-private` are required by the Web Playback SDK);
- append:

```ts
export async function refreshTokens(o: { clientId: string; refreshToken: string }, fetchFn: typeof fetch = fetch): Promise<TokenResponse> {
  const res = await fetchFn('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: o.refreshToken, client_id: o.clientId }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(`Spotify token refresh failed: ${res.status} ${err.error ?? ''}`);
  }
  return res.json();
}
```

Create `src/spotify/session.ts`:

```ts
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
```

- [ ] **Step 4: Run.** `npx tsc --noEmit -p .` and `npx vitest run`. Expected: all pass.
- [ ] **Step 5: Commit:** `git add src/spotify tests/unit`, then `git commit -m "feat: Spotify tokens that refresh and expire"`.

---

### Task 3: Requests, errors and the live room's data

**Files:**
- Create: `src/spotify/api.ts`, `src/ui/messages.ts`, `src/data/load.ts`, `tests/unit/api.test.ts`

- [ ] **Step 1: Write the failing test** `tests/unit/api.test.ts`

```ts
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
  it('asks for the profile, top 5 artists, top 50 songs and now playing, and builds a live room', async () => {
    const asked: string[] = [];
    const api = { get: async (p: string) => { asked.push(p); return p === '/me' ? { display_name: 'Ana' } : p.startsWith('/me/top') ? { items: [] } : null; }, all: async () => [], put: async () => {} } as unknown as Api;
    expect(await loadRoom(api)).toEqual({ owner: { displayName: 'Ana', isDemo: false }, kit: null, artists: [], albums: [], nowPlaying: null });
    expect(asked.sort()).toEqual(['/me', '/me/player/currently-playing', '/me/top/artists?limit=5&time_range=medium_term', '/me/top/tracks?limit=50&time_range=medium_term']);
  });
});
```

- [ ] **Step 2: Run it and show it failing.** Run `npx vitest run tests/unit/api.test.ts`. Expected: FAIL, because the modules don't exist. **Stop for John's OK on the red test.**
- [ ] **Step 3: Implement.**

`src/spotify/api.ts`:

```ts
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
      catch (e) { if (e instanceof SignedOut) throw new ApiError('signed-out', 401); throw e; }
      const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      res = await fetchFn(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      if (res.status !== 401) break;
    }
    if (res.status === 204) return null;
    if (res.ok) { const text = await res.text(); return text ? JSON.parse(text) : null; }
    const err = (await res.json().catch(() => ({}))) as { reason?: string; error?: { reason?: string } };
    const reason = err.reason ?? err.error?.reason;
    if (res.status === 401) throw new ApiError('signed-out', 401);
    if (res.status === 403) throw new ApiError(reason === 'PREMIUM_REQUIRED' ? 'premium' : 'invite-only', 403); // dev-mode apps answer 403 to accounts not on the list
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
```

`src/ui/messages.ts`:

```ts
import type { ApiErrorKind } from '../spotify/api';

export type Problem = ApiErrorKind | 'unsupported' | 'demo';
const TEXT: Record<Problem, string> = {
  'invite-only': 'This room is invite-only. Ask John to add your Spotify account.',
  premium: 'Playing here needs Spotify Premium.',
  quota: "Spotify's limit for this app is used up. Try again later.",
  'signed-out': 'Sign in again.',
  demo: 'Sign in with Spotify Premium to play.',
  failed: "Spotify didn't answer. Try again later.",
  unsupported: "This browser can't play Spotify.",
};
export const messageFor = (p: Problem) => TEXT[p];
export const isProblem = (s: string | null): s is Problem => s !== null && Object.hasOwn(TEXT, s);
```

`src/data/load.ts`:

```ts
import type { Api } from '../spotify/api';
import type { RoomModel } from './types';
import { toArtists, rankAlbums, toNowPlaying, type SArtist, type STrack, type SNowPlaying } from './live';

export async function loadRoom(api: Api): Promise<RoomModel> {
  const [me, artists, top, playing] = await Promise.all([
    api.get<{ display_name: string | null }>('/me'),
    api.get<{ items: SArtist[] }>('/me/top/artists?limit=5&time_range=medium_term'),
    api.get<{ items: STrack[] }>('/me/top/tracks?limit=50&time_range=medium_term'),
    api.get<SNowPlaying>('/me/player/currently-playing'),
  ]);
  const tracks = top?.items ?? [];
  return { owner: { displayName: me?.display_name || 'You', isDemo: false }, kit: null, artists: toArtists(artists?.items ?? [], tracks), albums: rankAlbums(tracks), nowPlaying: toNowPlaying(playing) };
}
```

- [ ] **Step 4: Run.** `npx tsc --noEmit -p .` and `npx vitest run`. Expected: all pass.
- [ ] **Step 5: Commit:** `git add src tests/unit/api.test.ts`, then `git commit -m "feat: Spotify requests, error messages and live room data"`.

---

### Task 4: Typed frames, progress bar and clock

**Files:**
- Create: `src/ui/typed.ts`, `tests/unit/typed.test.ts`

- [ ] **Step 1: Write the failing test** `tests/unit/typed.test.ts`

```ts
import { describe, it, expect } from 'vitest';
import { frame, bar, clock } from '../../src/ui/typed';

describe('frame', () => {
  it('builds top, bottom and side lines from a repeating pattern, sized in character cells', () => {
    expect(frame(8, 4, '=#', '#')).toEqual({ top: '+=#=#=#+', bottom: '+=#=#=#+', side: '#\n#' });
    expect(frame(5, 3, '-', '|')).toEqual({ top: '+---+', bottom: '+---+', side: '|' });
  });
  it('draws nothing when the box is too small', () => {
    expect(frame(1, 5, '-', '|')).toEqual({ top: '', bottom: '', side: '' });
  });
});

describe('bar', () => {
  it('fills in proportion and stays inside its width', () => {
    expect(bar(60, 120)).toBe('=====-----');
    expect(bar(500, 100)).toBe('==========');
    expect(bar(10, 0)).toBe('----------');
    expect(bar(1, 4, 4)).toBe('=---');
  });
});

describe('clock', () => {
  it('shows minutes and seconds', () => {
    expect([clock(0), clock(61_999), clock(185_000), clock(-5)]).toEqual(['0:00', '1:01', '3:05', '0:00']);
  });
});
```

- [ ] **Step 2: Run it and show it failing.** Run `npx vitest run tests/unit/typed.test.ts`. Expected: FAIL. **Stop for John's OK on the red test.**
- [ ] **Step 3: Implement** `src/ui/typed.ts`:

```ts
// Real typed characters for frames and progress. attachFrame is the only DOM part.
export function frame(cols: number, rows: number, h: string, v: string) {
  if (cols < 2 || rows < 2) return { top: '', bottom: '', side: '' };
  const edge = '+' + h.repeat(cols).slice(0, cols - 2) + '+';
  return { top: edge, bottom: edge, side: Array(rows - 2).fill(v).join('\n') };
}

export function bar(position: number, duration: number, width = 10) {
  const done = duration > 0 ? Math.min(width, Math.max(0, Math.round((position / duration) * width))) : 0;
  return '='.repeat(done) + '-'.repeat(width - done);
}

export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Draws a typed frame around `box`, redrawn to fit whenever the box changes size. */
export function attachFrame(box: HTMLElement, h: string, v: string) {
  const part = (cls: string) => {
    const s = document.createElement('span');
    s.className = `frame ${cls}`;
    s.setAttribute('aria-hidden', 'true');
    box.append(s);
    return s;
  };
  const [top, bottom, left, right, probe] = ['top', 'bottom', 'left', 'right', 'probe'].map(part);
  probe.textContent = 'MMMMMMMMMM';
  new ResizeObserver(() => {
    const cw = probe.getBoundingClientRect().width / 10, lh = parseFloat(getComputedStyle(box).lineHeight);
    if (!cw || !lh) return;
    const f = frame(Math.floor(box.clientWidth / cw), Math.floor(box.clientHeight / lh), h, v);
    top.textContent = bottom.textContent = f.top;
    left.textContent = right.textContent = f.side;
  }).observe(box);
}
```

- [ ] **Step 4: Run.** `npx vitest run`. Expected: all pass.
- [ ] **Step 5: Commit:** `git add src/ui/typed.ts tests/unit/typed.test.ts`, then `git commit -m "feat: typed frames, progress bar and clock"`.

---

### Task 5: Sign-in and your live room

**Files:**
- Create: `src/ui/source.ts`, `src/spotify/signin.ts`, `src/ui/live.ts`, `src/demo/source.ts`, `src/demo/discography.json` (`{}`), `tests/e2e/spotify.ts`, `tests/e2e/signin.spec.ts`
- Move: `git mv src/ui/demo.ts src/ui/room.ts`
- Modify: `src/ui/room.ts`, `src/ui/landing.ts`, `src/main.ts`, `src/room/tempo.ts` (`bpmFor` takes `{ isPlaying; tempo? } | null`), `src/ui/room.css`, `tests/e2e/demo.spec.ts`
- Delete: `src/dev/checks.ts`; the Spotify embed: `tests/e2e/player.spec.ts`, its route in `tests/e2e/helpers.ts`, `'open.spotify.com'` in `tests/e2e/hosts.spec.ts`'s `ALLOWED`, and the `.player` rule in `room.css` (the new `room.ts` template has no `<iframe>`)

- [ ] **Step 1: Write the failing tests.** Create the stub `tests/e2e/spotify.ts`:

```ts
// Stands in for every Spotify host: sign-in, the token endpoint, the Web API and the Web Playback SDK.
import type { Page } from '@playwright/test';
import { stubNetwork } from './helpers';

const link = (kind: string, id: string) => ({ external_urls: { spotify: `https://open.spotify.com/${kind}/${id}` } });
const img = (id: string) => [{ url: `https://i.scdn.co/image/${id}` }];
const ref = { id: 'ar1', name: 'Ada Loop', ...link('artist', 'ar1') };
export const ARTISTS = ['Ada Loop', 'Bo Static', 'Cy Tape', 'Di Reverb', 'Ed Fader'].map((name, i) => ({ id: `ar${i + 1}`, name, genres: [], images: img(`ar${i + 1}`), ...link('artist', `ar${i + 1}`) }));
const album = (id: string, name: string, type: string, date: string) => ({ id, name, album_type: type, release_date: date, images: img(id), uri: `spotify:album:${id}`, artists: [ref], ...link('album', id) });
export const RELEASES = [album('al1', 'First Light', 'album', '2018-03-02'), album('al2', 'Second Wind', 'album', '2022-09-09'), album('sg1', 'Night Bus', 'single', '2023-01-20'), album('cp1', 'Best Of', 'compilation', '2024-01-01')];
const track = (id: string, name: string, n: number, al?: ReturnType<typeof album>) => ({ id, name, track_number: n, duration_ms: 185_000, uri: `spotify:track:${id}`, artists: [ref], ...link('track', id), ...(al ? { album: al } : {}) });
export const TRACKS = [track('tr1', 'Opening', 1), track('tr2', 'Halfway', 2), track('tr3', 'Closing', 3)];
const TOP = [track('tt1', 'Hit One', 1, RELEASES[1]), track('tt2', 'Hit Two', 2, RELEASES[1]), track('tt3', 'Hit Three', 1, RELEASES[0]), track('tt4', 'Hit Four', 1, RELEASES[2])];

const fakeSdk = (mode: 'premium' | 'free') => `
window.__sdk = { calls: [], player: null };
window.Spotify = { Player: class {
  constructor(o) { this.o = o; this.l = {}; window.__sdk.player = this; }
  addListener(e, f) { (this.l[e] ||= []).push(f); return true; }
  emit(e, d) { (this.l[e] || []).forEach((f) => f(d)); }
  connect() { setTimeout(() => ${mode === 'free' ? "this.emit('account_error', { message: 'premium' })" : "this.emit('ready', { device_id: 'dev1' })"}); return Promise.resolve(true); }
  activateElement() { window.__sdk.calls.push('activate'); return Promise.resolve(); }
  togglePlay() { window.__sdk.calls.push('toggle'); return Promise.resolve(); }
} };
window.onSpotifyWebPlaybackSDKReady && window.onSpotifyWebPlaybackSDKReady();`;

export type StubOptions = { signedIn?: boolean; expired?: boolean; refresh?: 'ok' | 'invalid_grant'; nowPlaying?: 'song' | null; sdk?: 'premium' | 'free'; fail?: Record<string, { status: number; body?: unknown }> };

export async function stubSpotify(page: Page, o: StubOptions = {}) {
  await stubNetwork(page);
  const plays: { device: string | null; body: unknown }[] = [];
  if (o.signedIn !== false) {
    // once per tab, so signing out sticks across reloads
    await page.addInitScript((expiresAt) => {
      if (sessionStorage.getItem('stub-signed-in')) return;
      sessionStorage.setItem('stub-signed-in', '1');
      localStorage.setItem('chill-session.tokens', JSON.stringify({ access: 'acc', refresh: 'ref', expiresAt }));
    }, o.expired ? 0 : Date.now() + 3_600_000);
  }
  await page.route(/^https:\/\/accounts\.spotify\.com\/authorize/, (r) => {
    const u = new URL(r.request().url());
    return r.fulfill({ status: 302, headers: { location: `${u.searchParams.get('redirect_uri')}?code=code1&state=${u.searchParams.get('state')}` } });
  });
  await page.route('https://accounts.spotify.com/api/token', (r) => o.refresh === 'invalid_grant'
    ? r.fulfill({ status: 400, json: { error: 'invalid_grant' } })
    : r.fulfill({ json: { access_token: 'acc2', token_type: 'Bearer', expires_in: 3600, refresh_token: 'ref2', scope: '' } }));
  await page.route('https://api.spotify.com/v1/**', (r) => {
    const u = new URL(r.request().url()), p = u.pathname.replace(/^\/v1/, '');
    const fail = o.fail?.[p];
    if (fail) return r.fulfill({ status: fail.status, json: fail.body ?? {} });
    if (p === '/me/player/play') { plays.push({ device: u.searchParams.get('device_id'), body: r.request().postDataJSON() }); return r.fulfill({ status: 204 }); }
    if (p === '/me') return r.fulfill({ json: { id: 'ana', display_name: 'Ana' } });
    if (p === '/me/top/artists') return r.fulfill({ json: { items: ARTISTS, next: null } });
    if (p === '/me/top/tracks') return r.fulfill({ json: { items: TOP, next: null } });
    if (p === '/me/player/currently-playing') return o.nowPlaying === null ? r.fulfill({ status: 204 }) : r.fulfill({ json: { is_playing: true, item: TOP[0] } });
    if (/^\/artists\/[^/]+\/albums$/.test(p)) return u.searchParams.get('offset')
      ? r.fulfill({ json: { items: RELEASES.slice(2), next: null } })
      : r.fulfill({ json: { items: RELEASES.slice(0, 2), next: `${u.origin}${u.pathname}?include_groups=album,single&offset=2` } });
    if (/^\/albums\/[^/]+\/tracks$/.test(p)) return r.fulfill({ json: { items: TRACKS, next: null } });
    return r.fulfill({ status: 404, json: {} });
  });
  await page.route('https://sdk.scdn.co/spotify-player.js', (r) => r.fulfill({ contentType: 'text/javascript', body: fakeSdk(o.sdk ?? 'premium') }));
  return { plays };
}
```

Create `tests/e2e/signin.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { stubSpotify, ARTISTS, type StubOptions } from './spotify';

test('Connect Spotify asks for the six permissions and opens your live room', async ({ page }) => {
  await stubSpotify(page, { signedIn: false });
  await page.goto('/');
  const authorize = page.waitForRequest(/accounts\.spotify\.com\/authorize/);
  await page.getByRole('button', { name: 'Connect Spotify' }).click();
  expect(new URL((await authorize).url()).searchParams.get('scope')).toBe('user-top-read user-read-currently-playing streaming user-read-email user-read-private user-modify-playback-state');
  await expect(page).toHaveURL(/\?room=me$/);
  await expect(page.getByRole('list', { name: 'Room inventory' }).getByRole('button')).toHaveText(ARTISTS.map((a) => a.name));
  await expect(page.locator('a.cover')).toHaveCount(3);
  await expect(page.locator('#now')).toHaveText('Now playing: Hit One');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('chill-session.tokens')!).access)).toBe('acc2');
});

test('the room says when nothing is playing', async ({ page }) => {
  await stubSpotify(page, { nowPlaying: null });
  await page.goto('/?room=me');
  await expect(page.locator('#now')).toHaveText('Nothing playing');
});

test('Sign out returns to the landing page, signed out', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Connect Spotify' })).toBeVisible();
  await page.goto('/?room=me');
  await expect(page.getByRole('button', { name: 'Connect Spotify' })).toBeVisible();
});

const cases: [string, StubOptions, string][] = [
  ['an account not on the app’s list', { fail: { '/me': { status: 403 } } }, 'This room is invite-only. Ask John to add your Spotify account.'],
  ['an expired sign-in', { expired: true, refresh: 'invalid_grant' }, 'Sign in again.'],
  ['a used-up quota', { fail: { '/me': { status: 429, body: { reason: 'QUOTA_EXCEEDED' } } } }, "Spotify's limit for this app is used up. Try again later."],
];
for (const [name, options, text] of cases) {
  test(`${name} lands on the landing page with the right message`, async ({ page }) => {
    await stubSpotify(page, options);
    await page.goto('/?room=me');
    await expect(page.getByRole('alert')).toHaveText(text);
  });
}
```

In `tests/e2e/demo.spec.ts`, change `toBeDisabled()` to `toBeEnabled()`. The demo still makes no Spotify API calls.

- [ ] **Step 2: Run them and show them failing.** Run `npx playwright test signin demo`. Expected: FAIL, because "Connect Spotify" is disabled and `?room=me` shows the landing page. **Stop for John's OK on the red tests.**
- [ ] **Step 3: Implement.**

`src/ui/source.ts`:

```ts
import type { Artist, Release, Track } from '../data/types';
import type { Problem } from './messages';

export type PlayState = { trackUri: string; trackName: string; paused: boolean; position: number; duration: number };
export type Playback = { play(release: Release, track: Track): Promise<void>; toggle(): Promise<void>; onState(f: (s: PlayState | null) => void): void; onProblem(f: (p: Problem) => void): void };
export type Source = { releases(artist: Artist): Promise<Release[]>; tracks(release: Release): Promise<Track[]>; playback: Playback | null; signOut?: () => void };
```

`src/demo/discography.json`: `{}`. Task 8 fills it.

`src/demo/source.ts`:

```ts
import data from './discography.json';
import type { Release, Track } from '../data/types';
import type { Source } from '../ui/source';

type Saved = Record<string, { releases: Release[]; tracks: Record<string, Track[]> }>;
const saved = data as unknown as Saved;

export const demoSource: Source = {
  releases: async (a) => saved[a.id]?.releases ?? [],
  tracks: async (r) => Object.values(saved).find((s) => s.tracks[r.id])?.tracks[r.id] ?? [],
  playback: null,
};
```

`src/spotify/signin.ts`:

```ts
import { CLIENT_ID, REDIRECT_URI } from './config';
import { authorizeUrl, challengeFor, createVerifier, exchangeCode } from './auth';
import { readCallback, saveTokens } from './session';

const KEY = 'chill-session.pkce';

export async function startSignIn() {
  const verifier = createVerifier(), state = createVerifier();
  sessionStorage.setItem(KEY, JSON.stringify({ verifier, state }));
  location.assign(authorizeUrl({ clientId: CLIENT_ID, redirectUri: REDIRECT_URI, challenge: await challengeFor(verifier), state }));
}

export async function finishSignIn(url: URL) {
  const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { verifier: string; state: string } | null;
  sessionStorage.removeItem(KEY);
  const code = readCallback(url, saved?.state ?? null);
  saveTokens(await exchangeCode({ clientId: CLIENT_ID, redirectUri: REDIRECT_URI, code, verifier: saved!.verifier }), Date.now());
}
```

`src/room/tempo.ts`: change the signature to `export const bpmFor = (np: { isPlaying: boolean; tempo?: number } | null) => ...`. The body stays the same.

`src/ui/room.ts` (moved from `demo.ts`). Replace the top of `mountDemo` through the covers with the following. The covers loop, `loadSheets`, the canvas setup and the mouse handlers stay as they are.

```ts
import type { RoomModel } from '../data/types';
import type { Source } from './source';
// (existing imports: mountInventory, logoUrl, CELL, buildScene, coverAt, loadSheets, CREATURES, bpmFor, stepMs, paint, Pointer)

export type Rug = { trackName: string; isPlaying: boolean } | null;

export async function mountRoom(el: HTMLElement, model: RoomModel, source: Source) {
  const fans = model.artists.slice(0, 4).map((a) => a.name);
  const albums = model.albums.slice(0, 3);
  el.innerHTML = `<h1 class="sr-only">${model.owner.isDemo ? "John's room" : 'Your room'}</h1>
    <div class="bar"></div>
    <div class="layout"><div class="room-col">
      <div class="fit"><div class="stage"><canvas width="1120" height="980" role="img"></canvas></div></div>
      <p class="sr-only" id="now" aria-live="polite"></p>
      <p class="logo"><img src="${logoUrl}" alt="Spotify" width="100"></p>
      <p class="credit">Skeleton and clothing sprites from the Liberated Pixel Cup by Johannes Sjölund (wulax) and contributors, CC BY-SA 3.0 / GPL 3, recoloured. Creatures: little weirdos by pebonius, CC0.</p>
    </div></div>`;
  const col = el.querySelector<HTMLElement>('.room-col')!;
  const bar = el.querySelector<HTMLElement>('.bar')!;
  const now = el.querySelector<HTMLElement>('#now')!;
  // ...canvas, stage, fit as before; the ResizeObserver now measures and observes `col`, not `el`:
  //    const s = Math.min(1, col.clientWidth / 1120); ... }).observe(col);
  // ...aria-label and covers as before...
  mountInventory(col, stage, model); // Task 6 replaces the card with the panel

  // ...sheets, ctx, step, pointer as before, then:
  let rug: Rug = model.nowPlaying;
  let userPaused = false;
  let timer = 0;
  const moving = () => bpmFor(rug) > 0 && !userPaused;
  const draw = () => paint(ctx, buildScene({ names: model.artists.map((a) => a.name), fans, track: rug?.trackName ?? null, covers: albums.length, step }), sheets, fans.length, moving() ? step : null, pointer);
  // ...mouse handlers as before...
  const motion = Object.assign(document.createElement('button'), { type: 'button', className: 'motion' });
  const run = () => {
    clearInterval(timer);
    if (moving()) timer = window.setInterval(() => { step++; draw(); }, stepMs(bpmFor(rug)));
    motion.textContent = userPaused ? 'Play motion' : 'Pause motion';
    motion.hidden = bpmFor(rug) === 0;
    draw();
  };
  motion.addEventListener('click', () => { userPaused = !userPaused; run(); });
  bar.append(motion);
  if (source.signOut) {
    const out = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Sign out' });
    out.addEventListener('click', source.signOut);
    bar.append(out);
  }
  const say = () => { now.textContent = rug ? `Now playing: ${rug.trackName}` : 'Nothing playing'; };
  say();
  run();
  return {
    setNowPlaying(next: Rug) {
      if (next?.trackName === rug?.trackName && next?.isPlaying === rug?.isPlaying) return;
      rug = next; say(); run();
    },
  };
}
```

`src/ui/live.ts`:

```ts
import { CLIENT_ID } from '../spotify/config';
import { createApi, ApiError } from '../spotify/api';
import { tokenSource, signOut } from '../spotify/session';
import { loadRoom } from '../data/load';
import type { RoomModel } from '../data/types';
import { toNowPlaying, toReleases, toTracks, type SAlbum, type STrack, type SNowPlaying } from '../data/live';
import { mountRoom } from './room';

const home = (note?: string) => location.replace(import.meta.env.BASE_URL + (note ? `?note=${note}` : ''));

/** Signed out or refused: back to the landing page with the reason. Anything else is the caller's to show. */
export function guard<T>(p: Promise<T>): Promise<T> {
  return p.catch((e) => {
    if (e instanceof ApiError && (e.kind === 'signed-out' || e.kind === 'invite-only')) { signOut(); home(e.kind); }
    throw e;
  });
}

export async function mountLive(app: HTMLElement) {
  const tokens = tokenSource(localStorage, CLIENT_ID);
  const api = createApi(tokens);
  let model: RoomModel;
  try { model = await loadRoom(api); }
  catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.kind === 'signed-out' || e.kind === 'invite-only') signOut();
    return home(e.kind);
  }
  const room = await mountRoom(app, model, {
    releases: (a) => guard(api.all<SAlbum>(`/artists/${a.id}/albums?include_groups=album,single&limit=10`)).then(toReleases),
    tracks: (r) => guard(api.all<STrack>(`/albums/${r.id}/tracks?limit=50`)).then(toTracks),
    playback: null, // Task 7
    signOut: () => { signOut(); home(); },
  });
  window.setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    guard(api.get<SNowPlaying>('/me/player/currently-playing')).then((b) => room.setNowPlaying(toNowPlaying(b)), () => {}); // the rug keeps its last song on a failed check
  }, 15_000);
}
```

`src/ui/landing.ts`:

```ts
import { startSignIn } from '../spotify/signin';
import { loadTokens } from '../spotify/session';
import { isProblem, messageFor } from './messages';

export function mountLanding(el: HTMLElement, note: string | null) {
  const signedIn = loadTokens() !== null;
  el.innerHTML = `<div class="landing"><h1>Chill Session</h1>
    ${isProblem(note) ? `<p role="alert">${messageFor(note)}</p>` : ''}
    <a href="?room=demo">Peek at John's room</a>
    ${signedIn ? '<a href="?room=me">Open your room</a>' : '<button type="button">Connect Spotify</button>'}</div>`;
  el.querySelector('.landing button')?.addEventListener('click', () => { void startSignIn(); });
}
```

`src/main.ts`:

```ts
import './ui/room.css';
import snapshot from './demo/snapshot.json';
import type { RoomModel } from './data/types';
import { demoSource } from './demo/source';
import { loadTokens } from './spotify/session';
import { mountLanding } from './ui/landing';
import { mountRoom } from './ui/room';

const app = document.querySelector<HTMLElement>('#app')!;
const q = new URLSearchParams(location.search);
const base = import.meta.env.BASE_URL;

if (location.pathname.endsWith('/callback')) {
  import('./spotify/signin')
    .then((m) => m.finishSignIn(new URL(location.href)))
    .then(() => location.replace(`${base}?room=me`), () => location.replace(`${base}?note=failed`));
} else if (q.get('room') === 'demo') {
  void mountRoom(app, snapshot as unknown as RoomModel, demoSource);
} else if (q.get('room') === 'me' && loadTokens()) {
  import('./ui/live').then((m) => m.mountLive(app));
} else {
  mountLanding(app, q.get('note'));
}
```

Delete `src/dev/checks.ts`.

`src/ui/room.css`:
- add `[hidden] { display: none !important; }` and `.bar { display: flex; gap: 1rem; justify-content: center; margin: 0.5rem 0; }`;
- delete the `.motion` rule;
- add `.landing [role="alert"] { color: #ff3b30; }`.

- [ ] **Step 4: Run.** `npx tsc --noEmit -p .`, `npx vitest run`, then `npx playwright test`. Expected: all pass, including the old demo, fit, covers, motion and inventory tests.
- [ ] **Step 5: Check in the browser pane** (dev server): the landing page, `?room=demo` and the console. Then commit: `git add -A src tests`, then `git commit -m "feat: sign in with Spotify and open your live room"`.

---

### Task 6: The slide and the album box

**Files:**
- Create: `src/ui/panel.ts`, `tests/e2e/panel.spec.ts`
- Modify: `src/ui/inventory.ts`, `src/ui/room.ts`, `src/ui/room.css`, `tests/e2e/inventory.spec.ts`, `tests/e2e/a11y.spec.ts`

- [ ] **Step 1: Write the failing tests** `tests/e2e/panel.spec.ts`:

```ts
import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, ARTISTS } from './spotify';

const roomAndSide = async (page: Page) => ({ room: (await page.locator('canvas').boundingBox())!, side: (await page.locator('.side').boundingBox())! });

test('clicking a fan slides the room left and fills the album box: albums, then singles, from every page', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  const before = (await page.locator('canvas').boundingBox())!;
  await page.locator('.fan').first().click();
  const box = page.getByRole('region', { name: 'Albums and singles' });
  await expect(box.getByRole('heading', { level: 2 })).toHaveText(ARTISTS[0].name);
  await expect(box.getByRole('heading', { level: 3 })).toHaveText(['Albums', 'Singles and EPs']);
  await expect(box.locator('.releases a')).toHaveText(['Second Wind', 'First Light', 'Night Bus']);
  await expect(box.getByRole('button', { name: 'Load Second Wind into the player' })).toBeVisible();
  await expect.poll(async () => { const { room, side } = await roomAndSide(page); return room.x + room.width <= side.x + 1 && room.width < before.width; }).toBe(true);
  await expect(box.locator('.frame.top')).toHaveText(/^\+[=#]+\+$/);
});

test('Escape slides the room back, centred, and returns focus to the artist', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  const artist = page.getByRole('list', { name: 'Room inventory' }).getByRole('button', { name: ARTISTS[1].name });
  await artist.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.albums h2')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.side')).toBeHidden();
  await expect(artist).toBeFocused();
  await expect.poll(async () => {
    const room = (await page.locator('canvas').boundingBox())!, space = await page.evaluate(() => document.documentElement.clientWidth);
    return Math.abs(room.x - (space - room.x - room.width));
  }).toBeLessThan(1);
});

test('the Close button closes the panel too', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await page.getByRole('button', { name: '[x] Close' }).click();
  await expect(page.locator('.side')).toBeHidden();
});

test('on a phone the album box stacks under the room without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await expect(page.locator('.releases a')).toHaveCount(3);
  const { room, side } = await roomAndSide(page);
  expect(side.y).toBeGreaterThanOrEqual(room.y + room.height - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

for (const [width, radius] of [[1280, 8], [390, 4]] as const) {
  test(`album box covers are unaltered with ${radius}px corners at ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubSpotify(page);
    await page.goto('/?room=me');
    await page.locator('.fan').first().click();
    const img = page.locator('.release img').first();
    await img.scrollIntoViewIfNeeded();
    expect(await img.evaluate((e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return { transform: s.transform, filter: s.filter, opacity: s.opacity, radius: parseFloat(s.borderTopLeftRadius), square: Math.abs(r.width - r.height) < 0.5, onTop: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e }; }))
      .toEqual({ transform: 'none', filter: 'none', opacity: '1', radius, square: true, onTop: true });
  });
}

test('a used-up quota shows its message in the album box, and the room stays', async ({ page }) => {
  await stubSpotify(page, { fail: { '/artists/ar1/albums': { status: 429, body: { reason: 'QUOTA_EXCEEDED' } } } });
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await expect(page.locator('.albums [role="alert"]')).toHaveText("Spotify's limit for this app is used up. Try again later.");
  await expect(page.locator('a.cover')).toHaveCount(3);
});

test('the demo room opens the album box too (empty until Task 8 saves its data)', async ({ page }) => {
  await stubSpotify(page, { signedIn: false });
  await page.goto('/?room=demo');
  await page.locator('.fan').first().click();
  await expect(page.locator('.albums')).toContainText('No albums or singles to show.');
});
```

In `tests/e2e/inventory.spec.ts`:
- keep the list-contents assertions;
- replace the card and fan tests with "pressing Enter on an artist opens the album box with that artist's name": demo route, `.albums h2` has the artist's name.

In `tests/e2e/a11y.spec.ts`, rename the card test to "the open album box has no serious or critical axe violations". It opens the first inventory artist on `?room=me` with `stubSpotify`, and waits for `.releases a` before running axe.

- [ ] **Step 2: Run them and show them failing.** Run `npx playwright test panel inventory a11y`. Expected: FAIL, because there's no `.side` and no album box. **Stop for John's OK on the red tests.**
- [ ] **Step 3: Implement.**

`src/ui/inventory.ts`:
- `mountInventory(el, stage, model, open: (a: Artist) => void)`;
- delete the dialog;
- list buttons get `data-artist="<id>"` and call `open(a)`;
- fan hit areas call `open(a)`.

`src/ui/panel.ts`:

```ts
import type { Artist, Release } from '../data/types';
import type { Source } from './source';
import { ApiError } from '../spotify/api';
import { messageFor } from './messages';
import { attachFrame } from './typed';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);

export function mountPanel(layout: HTMLElement, source: Source, pick: (r: Release) => void) {
  const side = make('aside', { className: 'side', hidden: true });
  side.setAttribute('aria-label', 'Artist');
  const close = make('button', { type: 'button', className: 'close', textContent: '[x] Close' });
  const box = make('section', { className: 'albums framed' });
  box.setAttribute('aria-label', 'Albums and singles');
  const heading = make('h2', { tabIndex: -1 });
  const scroll = make('div', { className: 'scroll' });
  box.append(heading, scroll);
  attachFrame(box, '=#', '#');
  side.append(close, box);
  layout.append(side);

  let current: Artist | null = null;
  let ticket = 0; // a slow answer for an earlier artist must not overwrite a newer one

  const item = (r: Release) => {
    const cover = make('button', { type: 'button', className: 'release' });
    cover.setAttribute('aria-label', `Load ${r.name} into the player`);
    cover.append(make('img', { src: r.imageUrl, alt: '' }));
    cover.addEventListener('click', () => pick(r));
    const li = make('li');
    li.append(cover, make('a', { href: r.spotifyUrl, textContent: r.name }));
    return li;
  };

  async function open(a: Artist) {
    current = a;
    const mine = ++ticket;
    layout.classList.add('open');
    side.hidden = false;
    heading.replaceChildren(make('a', { href: a.spotifyUrl, textContent: a.name }));
    scroll.replaceChildren(make('p', { textContent: 'Loading…' }));
    heading.focus();
    try {
      const rs = await source.releases(a);
      if (mine !== ticket) return;
      const group = (kind: Release['kind'], title: string) => {
        const list = rs.filter((r) => r.kind === kind);
        if (!list.length) return [];
        const ul = make('ul', { className: 'releases' });
        ul.append(...list.map(item));
        return [make('h3', { textContent: title }), ul];
      };
      const body = [...group('album', 'Albums'), ...group('single', 'Singles and EPs')];
      scroll.replaceChildren(...(body.length ? body : [make('p', { textContent: 'No albums or singles to show.' })]));
    } catch (e) {
      if (mine !== ticket) return;
      const p = make('p', { textContent: messageFor(e instanceof ApiError ? e.kind : 'failed') });
      p.setAttribute('role', 'alert');
      scroll.replaceChildren(p);
    }
  }

  function hide() {
    if (side.hidden) return;
    layout.classList.remove('open');
    side.hidden = true;
    document.querySelector<HTMLElement>(`[data-artist="${current?.id}"]`)?.focus();
  }
  close.addEventListener('click', hide);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  return { open, side };
}
```

In `src/ui/room.ts`:
- before `mountInventory`, add `const panel = mountPanel(el.querySelector<HTMLElement>('.layout')!, source, () => {});` (Task 7 passes the player's loader);
- call `mountInventory(col, stage, model, (a) => void panel.open(a))`.

`src/ui/room.css`: delete the `.card` rules, and add:

```css
.layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 0fr); transition: grid-template-columns 0.3s ease; }
.layout > * { min-width: 0; }
.side { display: grid; gap: 0.75rem; padding: 0.75rem; box-sizing: border-box; align-content: start; }
.close { justify-self: start; }
@media (min-width: 1000px) {
  .layout.open { grid-template-columns: minmax(0, 11fr) minmax(0, 9fr); }
  .side { position: sticky; top: 0; height: 100vh; grid-template-rows: auto minmax(0, 1fr) minmax(0, 1fr); align-content: stretch; }
}
@media (max-width: 999px) { .layout { grid-template-columns: minmax(0, 1fr); } .albums { max-height: 70vh; } }
.framed { position: relative; padding: 1.5em 2ch; }
.frame { position: absolute; white-space: pre; line-height: 1.5; pointer-events: none; }
.frame.top { top: 0; left: 0; } .frame.bottom { bottom: 0; left: 0; }
.frame.left { top: 1.5em; left: 0; } .frame.right { top: 1.5em; right: 0; }
.frame.probe { visibility: hidden; top: 0; left: 0; }
.albums { display: grid; grid-template-rows: auto minmax(0, 1fr); background: #000; }
.albums .frame, .albums h2, .albums h2 a, .albums h3 { color: #ff3b30; }
.albums h2 { margin: 0 0 0.5rem; }
.albums .scroll { overflow-y: auto; }
.releases { list-style: none; padding: 0; margin: 0 0 1rem; display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 1rem; }
.release { display: block; width: 100%; padding: 0; border: 0; background: none; }
.release img { display: block; width: 100%; aspect-ratio: 1; border-radius: 4px; }
@media (min-width: 1024px) { .release img { border-radius: 8px; } }
.releases a { display: block; margin-top: 0.25rem; color: #fff; overflow-wrap: anywhere; }
```

- [ ] **Step 4: Run.** `npx tsc --noEmit -p .`, `npx vitest run`, then `npx playwright test`. Expected: all pass.
- [ ] **Step 5: Check in the browser pane** at 1600 px and phone width with screenshots: the slide, the red frame, scrolling inside the box. Then commit: `git add src tests`, then `git commit -m "feat: artist panel with a red typed album box"`.

---

### Task 7: The ASCII player

**Files:**
- Create: `src/spotify/playback.ts`, `src/ui/player.ts`
- Create: `tests/e2e/player.spec.ts` (the embed's version was deleted in Task 5)
- Modify: `src/ui/panel.ts`, `src/ui/room.ts`, `src/ui/live.ts`, `src/ui/room.css`

- [ ] **Step 1: Write the failing tests.** `tests/e2e/player.spec.ts`:

```ts
import { test, expect, type Page } from '@playwright/test';
import { stubSpotify } from './spotify';

const sdk = (page: Page) => page.evaluate(() => (window as unknown as { __sdk: { calls: string[] } }).__sdk.calls);
const emit = (page: Page, state: unknown) => page.evaluate((s) => (window as unknown as { __sdk: { player: { emit(e: string, d: unknown): void } } }).__sdk.player.emit('player_state_changed', s), state);
const halfway = { paused: false, position: 92_500, duration: 185_000, track_window: { current_track: { uri: 'spotify:track:tr2', name: 'Halfway' } } };

test('the player waits for an album, lists its songs, and plays the clicked song in this browser', async ({ page }) => {
  const spotify = await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  const player = page.getByRole('region', { name: 'Player' });
  await expect(player).toContainText('Pick an album');
  await page.getByRole('button', { name: 'Load First Light into the player' }).click();
  await expect(player.locator('.tracks button')).toHaveText([/^01 Opening\s*3:05$/, /^02 Halfway\s*3:05$/, /^03 Closing\s*3:05$/]);
  await expect(player.getByRole('link', { name: 'First Light', exact: true })).toHaveAttribute('href', 'https://open.spotify.com/album/al1');
  await expect(player.getByRole('img', { name: 'Spotify', exact: true })).toBeVisible();
  await expect(player.getByRole('button', { name: 'Play', exact: true })).toBeDisabled();
  await player.getByRole('button', { name: /02 Halfway/ }).click();
  await expect.poll(() => spotify.plays).toEqual([{ device: 'dev1', body: { context_uri: 'spotify:album:al1', offset: { uri: 'spotify:track:tr2' } } }]);
  expect(await sdk(page)).toContain('activate');
  await emit(page, halfway);
  await expect(player.getByRole('button', { name: 'Pause', exact: true })).toBeEnabled();
  await expect(player.locator('[aria-current="true"]')).toContainText('Halfway');
  await expect(player.locator('.progress')).toHaveText(/^=====-----\s+1:3\d \/ 3:05$/);
  await expect(page.locator('#now')).toHaveText('Now playing: Halfway');
  await player.getByRole('button', { name: 'Pause', exact: true }).click();
  expect(await sdk(page)).toContain('toggle');
});

test('closing the panel keeps the music going, and reopening shows the same release', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await page.getByRole('button', { name: 'Load First Light into the player' }).click();
  await page.getByRole('region', { name: 'Player' }).getByRole('button', { name: /02 Halfway/ }).click();
  await emit(page, halfway);
  await page.keyboard.press('Escape');
  await expect(page.locator('#now')).toHaveText('Now playing: Halfway');
  expect(await sdk(page)).not.toContain('toggle');
  await page.locator('.fan').nth(1).click();
  await expect(page.getByRole('region', { name: 'Player' }).locator('[aria-current="true"]')).toContainText('Halfway');
});

test('a free account sees the Premium notice and cannot start songs', async ({ page }) => {
  await stubSpotify(page, { sdk: 'free' });
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await page.getByRole('button', { name: 'Load First Light into the player' }).click();
  const player = page.getByRole('region', { name: 'Player' });
  await expect(player).toContainText('Playing here needs Spotify Premium.');
  await expect(player.locator('.tracks button').first()).toBeDisabled();
});

test('a paused song stills the room and a playing one starts it, at the room’s own beat', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible();
  await page.locator('.fan').first().click();
  await page.getByRole('button', { name: 'Load First Light into the player' }).click();
  await emit(page, { ...halfway, paused: true });
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeHidden(); // paused song → still room, by the existing rule
  await emit(page, halfway);
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible();
});
```

- [ ] **Step 2: Run them and show them failing.** Run `npx playwright test player`. Expected: FAIL, because there's no Player region. **Stop for John's OK on the red tests.**
- [ ] **Step 3: Implement.**

`src/spotify/playback.ts`:

```ts
// Wraps Spotify's Web Playback SDK: this browser becomes a Spotify device named "Chill Session".
import type { Api } from './api';
import type { Playback, PlayState } from '../ui/source';
import type { Problem } from '../ui/messages';

type SdkState = { paused: boolean; position: number; duration: number; track_window: { current_track: { uri: string; name: string } | null } } | null;
type SdkPlayer = { addListener(e: string, f: (d: never) => void): boolean; connect(): Promise<boolean>; activateElement(): Promise<void>; togglePlay(): Promise<void> };
declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: { Player: new (o: { name: string; getOAuthToken(cb: (t: string) => void): void; volume?: number }) => SdkPlayer };
  }
}

export const SDK_URL = 'https://sdk.scdn.co/spotify-player.js';

export function createPlayback(api: Api, token: () => Promise<string>): Playback {
  const onState: ((s: PlayState | null) => void)[] = [];
  const onProblem: ((p: Problem) => void)[] = [];
  let last: Problem | null = null;
  const problem = (p: Problem) => { last = p; onProblem.forEach((f) => f(p)); };
  let player: SdkPlayer | null = null;

  const device = new Promise<string>((resolve) => {
    window.onSpotifyWebPlaybackSDKReady = () => {
      const p = new window.Spotify!.Player({ name: 'Chill Session', volume: 0.8, getOAuthToken: (cb) => { token().then(cb, () => problem('signed-out')); } });
      p.addListener('ready', ({ device_id }: { device_id: string }) => resolve(device_id));
      p.addListener('account_error', () => problem('premium'));
      p.addListener('initialization_error', () => problem('unsupported'));
      p.addListener('authentication_error', () => problem('signed-out'));
      p.addListener('playback_error', () => problem('failed'));
      p.addListener('player_state_changed', (s: SdkState) => {
        const t = s?.track_window.current_track;
        const state = s && t ? { trackUri: t.uri, trackName: t.name, paused: s.paused, position: s.position, duration: s.duration } : null;
        onState.forEach((f) => f(state));
      });
      player = p;
      void p.connect();
    };
  });
  const script = Object.assign(document.createElement('script'), { src: SDK_URL });
  script.addEventListener('error', () => problem('unsupported'));
  document.head.append(script);

  return {
    async play(release, track) {
      void player?.activateElement(); // inside the click, before any await: browsers only allow sound after a gesture
      await api.put(`/me/player/play?device_id=${encodeURIComponent(await device)}`, { context_uri: release.uri, offset: { uri: track.uri } });
    },
    async toggle() { await player?.togglePlay(); },
    onState: (f) => { onState.push(f); },
    onProblem: (f) => { onProblem.push(f); if (last) f(last); },
  };
}
```

`src/ui/player.ts`:

```ts
import type { Release, Track } from '../data/types';
import type { Playback, PlayState } from './source';
import { ApiError } from '../spotify/api';
import { messageFor, type Problem } from './messages';
import { attachFrame, bar, clock } from './typed';
import logoUrl from '../assets/spotify/logo-white.svg';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);

export function mountPlayer(host: HTMLElement, playback: Playback | null) {
  const box = make('section', { className: 'player framed' });
  box.setAttribute('aria-label', 'Player');
  const body = make('div', { className: 'scroll' });
  box.append(body);
  attachFrame(box, '-', '|');
  host.append(box);

  let release: Release | null = null;
  let tracks: Track[] = [];
  let state: PlayState | null = null;
  let stateAt = 0;
  let problem: Problem | null = playback ? null : 'demo';
  let toggle: HTMLButtonElement | null = null, progress: HTMLElement | null = null, note: HTMLElement | null = null;
  const buttons = new Map<string, HTMLButtonElement>();

  const mine = () => (state && tracks.some((t) => t.uri === state!.trackUri) ? state : null);
  const position = (s: PlayState) => (s.paused ? s.position : Math.min(s.duration, s.position + Date.now() - stateAt));

  /** Updates in place, so focus stays on the song you clicked. */
  function paint() {
    if (!release) return;
    const s = mine();
    const on = !!s && !s.paused;
    toggle!.textContent = on ? '[||]' : '[>]';
    toggle!.setAttribute('aria-label', on ? 'Pause' : 'Play');
    toggle!.disabled = !s || problem !== null;
    progress!.textContent = s ? `${bar(position(s), s.duration)} ${clock(position(s))} / ${clock(s.duration)}` : '';
    for (const [uri, b] of buttons) { b.disabled = problem !== null; if (s?.trackUri === uri) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
    note!.textContent = problem ? messageFor(problem) : '';
  }

  function render() {
    buttons.clear();
    if (!release) { body.replaceChildren(make('p', { textContent: 'Pick an album' })); return; }
    const r = release;
    const cover = make('a', { href: r.spotifyUrl, className: 'cover-link' });
    cover.append(make('img', { src: r.imageUrl, alt: `${r.name}, open in Spotify` }));
    const names = make('p', { className: 'names' });
    names.append(make('a', { href: r.spotifyUrl, textContent: r.name }), make('br'));
    r.artists.forEach((a, i) => { if (i) names.append(', '); names.append(make('a', { href: a.spotifyUrl, textContent: a.name })); });
    const head = make('div', { className: 'head' });
    head.append(cover, names, make('img', { src: logoUrl, alt: 'Spotify', width: 70, className: 'brand' }));
    toggle = make('button', { type: 'button', className: 'toggle' });
    toggle.addEventListener('click', () => { void playback?.toggle(); });
    progress = make('span', { className: 'progress' });
    progress.setAttribute('aria-hidden', 'true'); // a moving bar is noise to a screen reader; the song list says what plays
    const controls = make('div', { className: 'controls' });
    controls.append(toggle, progress);
    note = make('p', { className: 'note' });
    note.setAttribute('role', 'status');
    const list = make('ol', { className: 'tracks' });
    for (const t of tracks) {
      const b = make('button', { type: 'button' });
      b.append(make('span', { textContent: `${String(t.number).padStart(2, '0')} ${t.name}` }), make('span', { className: 'len', textContent: clock(t.durationMs) }));
      b.addEventListener('click', () => {
        playback?.play(r, t).catch((e) => { if (e instanceof ApiError && e.kind !== 'signed-out' && e.kind !== 'invite-only') { problem = e.kind; paint(); } });
      });
      buttons.set(t.uri, b);
      const li = make('li');
      li.append(b);
      list.append(li);
    }
    body.replaceChildren(head, controls, note, list);
    paint();
  }

  playback?.onState((s) => { state = s; stateAt = Date.now(); paint(); });
  playback?.onProblem((p) => { if (p !== 'signed-out') { problem = p; paint(); } });
  window.setInterval(() => { if (mine() && !state!.paused) paint(); }, 1000);
  render();

  return {
    show(r: Release, ts: Track[]) { release = r; tracks = ts; render(); },
    fail(p: Problem) { release = null; tracks = []; body.replaceChildren(Object.assign(make('p', { textContent: messageFor(p) }), { role: 'alert' })); },
  };
}
```

In `src/ui/panel.ts`, mount the player and wire covers to it:
- create it with `const player = mountPlayer(side, source.playback);` after `side.append(close, box)`;
- replace the `pick` parameter with an internal loader:

```ts
const pick = (r: Release) => source.tracks(r).then((ts) => player.show(r, ts), (e) => player.fail(e instanceof ApiError ? e.kind : 'failed'));
```

The signature becomes `mountPanel(layout, source)`, and `room.ts` stops passing `() => {}`.

In `src/ui/room.ts`, when `source.playback` exists, subscribe the rug:

```ts
source.playback?.onState((s) => handle.setNowPlaying(s ? { trackName: s.trackName, isPlaying: !s.paused } : null));
```

Name the returned object `handle`, and return it.

In `src/ui/live.ts`, create playback before `mountRoom`:

```ts
const playback = createPlayback(api, tokens.get);
playback.onProblem((p) => { if (p === 'signed-out') { signOut(); home('signed-out'); } });
const guarded = { ...playback, play: (r: Release, t: Track) => guard(playback.play(r, t)) };
```

Then pass `playback: guarded`, and add the imports.

`src/ui/room.css`:

```css
.player { background: #191414; color: #fff; }
.player .head { display: grid; grid-template-columns: 96px 1fr auto; gap: 0.75rem; align-items: start; }
.player .cover-link img { display: block; width: 96px; height: 96px; border-radius: 4px; }
@media (min-width: 1024px) { .player .cover-link img { border-radius: 8px; } }
.player .names { margin: 0; } .player .names a { color: #fff; } .player .names a:first-child { font-weight: bold; }
.player .controls { display: flex; gap: 1ch; align-items: center; margin: 0.75rem 0; }
.player .progress { white-space: pre; }
.player .note { color: #ff3b30; min-height: 1.5em; margin: 0; }
.player .scroll { overflow-y: auto; height: 100%; }
.tracks { list-style: none; padding: 0; margin: 0; }
.tracks button { display: flex; justify-content: space-between; gap: 2ch; width: 100%; padding: 0.15rem 0.5ch; border: 0; background: none; text-align: left; }
.tracks button[aria-current="true"] { font-weight: bold; } .tracks button[aria-current="true"]::before { content: '> '; }
.tracks .len { color: #999; }
.tracks button:disabled { color: #999; }
```

- [ ] **Step 4: Run.** `npx tsc --noEmit -p .`, `npx vitest run`, then `npx playwright test`. Expected: all pass.
- [ ] **Step 5: Check in the browser pane** with the stub's look (dev server, demo): the frame, the "Pick an album" state, and a phone width. Then commit: `git add -A src tests`, then `git commit -m "feat: typed ASCII player on Spotify's Web Playback SDK"`.

---

### Task 8: The demo room's discographies

**Files:**
- Create: `src/dev/saveDemo.ts`
- Modify: `src/main.ts` (DEV route), `src/demo/discography.json` (filled), `tests/unit/snapshot.test.ts`, `tests/e2e/panel.spec.ts` (the demo test)

- [ ] **Step 1: Write the failing tests.**
  - Append to `tests/unit/snapshot.test.ts`, with `import discography from '../../src/demo/discography.json';` and `import type { Release, Track } from '../../src/data/types';`:

```ts
describe('demo discography', () => {
  const disco = discography as unknown as Record<string, { releases: Release[]; tracks: Record<string, Track[]> }>;
  it('has albums or singles, with songs, for every demo artist, all with Spotify links', () => {
    for (const a of room.artists) {
      const d = disco[a.id];
      expect(d.releases.length).toBeGreaterThan(0);
      for (const r of d.releases) {
        expect(['album', 'single']).toContain(r.kind);
        expect(r.imageUrl).toMatch(COVER);
        expect(r.spotifyUrl).toMatch(OPEN('album'));
        expect(r.uri).toBe(`spotify:album:${r.id}`);
        expect(d.tracks[r.id].length).toBeGreaterThan(0);
        for (const t of d.tracks[r.id]) expect(t.uri).toBe(`spotify:track:${t.id}`);
      }
    }
  });
});
```

  - In `tests/e2e/panel.spec.ts`, replace the demo test with:

```ts
test('the demo room shows saved releases, and its player lists songs with play greyed out', async ({ page }) => {
  await stubSpotify(page, { signedIn: false });
  await page.goto('/?room=demo');
  await page.locator('.fan').first().click();
  await expect(page.locator('.albums h3').first()).toHaveText(/^(Albums|Singles and EPs)$/);
  await page.locator('.release').first().click();
  const player = page.getByRole('region', { name: 'Player' });
  await expect(player).toContainText('Sign in with Spotify Premium to play.');
  await expect(player.locator('.tracks button').first()).toBeDisabled();
  await expect(player.getByRole('button', { name: 'Play', exact: true })).toBeDisabled();
});
```

- [ ] **Step 2: Run them and show them failing.** Run `npx vitest run tests/unit/snapshot.test.ts` and `npx playwright test panel`. Expected: FAIL, because `discography.json` is `{}`. **Stop for John's OK on the red tests.**
- [ ] **Step 3: Implement** the DEV-only page `src/dev/saveDemo.ts`:

```ts
// DEV only: while John is signed in, fetch the demo artists' releases and songs once, for src/demo/discography.json.
import snapshot from '../demo/snapshot.json';
import { CLIENT_ID } from '../spotify/config';
import { createApi } from '../spotify/api';
import { tokenSource } from '../spotify/session';
import { toReleases, toTracks, type SAlbum, type STrack } from '../data/live';
import type { Release, Track } from '../data/types';

export async function saveDemo(app: HTMLElement) {
  app.innerHTML = '<h1>Save demo discographies</h1><p id="status">Working…</p><pre id="out"></pre>';
  const status = app.querySelector('#status')!, pre = app.querySelector('#out')!;
  const api = createApi(tokenSource(localStorage, CLIENT_ID));
  const out: Record<string, { releases: Release[]; tracks: Record<string, Track[]> }> = {};
  let requests = 0;
  for (const a of snapshot.artists) {
    const releases = toReleases(await api.all<SAlbum>(`/artists/${a.id}/albums?include_groups=album,single&limit=10`));
    const tracks: Record<string, Track[]> = {};
    for (const r of releases) { tracks[r.id] = toTracks(await api.all<STrack>(`/albums/${r.id}/tracks?limit=50`)); requests++; }
    out[a.id] = { releases, tracks };
    status.textContent = `${a.name}: ${releases.length} releases (${requests} album requests so far)`;
  }
  pre.textContent = JSON.stringify(out, null, 2);
  status.textContent = `Done: ${requests} album requests.`;
}
```

In `src/main.ts`, add this first branch:

```ts
if (import.meta.env.DEV && location.pathname.endsWith('/save-demo')) import('./dev/saveDemo').then((m) => m.saveDemo(app));
else if (location.pathname.endsWith('/callback')) { ... }
```

- [ ] **Step 4: Fill the data with John.**
  1. Tell John it costs one request per release plus one per 10 releases for the lists, so up to a few hundred against the app's quota.
  2. In the browser pane on `npm run dev`, John presses Connect Spotify and signs in himself.
  3. Open `http://127.0.0.1:5173/save-demo` and wait for "Done".
  4. Read `#out` with `javascript_tool`, and write it to `src/demo/discography.json`. Check that every cover URL is `i.scdn.co`.
- [ ] **Step 5: Run.** `npx vitest run` and `npx playwright test`. Expected: all pass.
- [ ] **Step 6: Commit:** `git add src tests`, then `git commit -m "feat: demo room discographies"`.

---

### Task 9: Accessibility, console, hosts and docs

**Files:**
- Modify: `tests/e2e/hosts.spec.ts`, `tests/e2e/a11y.spec.ts`, `tests/e2e/console.spec.ts`, `docs/NEXT_SESSION.md`, `docs/superpowers/specs/2026-12-11-artist-panel-and-player-design.md`

- [ ] **Step 1: Write the failing tests.**
  - `hosts.spec.ts`:
    - set `ALLOWED` to `127.0.0.1:4173`, `i.scdn.co`, `accounts.spotify.com`, `api.spotify.com` and `sdk.scdn.co`;
    - add a test that runs `stubSpotify`, opens `/?room=me`, opens the first fan, loads the first release and clicks a song;
    - assert every host is allowed, and that `sdk.scdn.co` was used.
  - `a11y.spec.ts`: add "the player with a song list has no serious or critical axe violations", on the live room after loading an album.
  - `console.spec.ts`: add "the live room logs no console errors" (`stubSpotify`, `?room=me`, open a fan, load a release).
- [ ] **Step 2: Run them.** These tests may pass on the first run. If they do, say so to John: they were never seen failing. If axe finds problems, fix them.
- [ ] **Step 3: Update the docs.** `docs/NEXT_SESSION.md`: the state. (The spec already carries this plan's changes.)
- [ ] **Step 4: Run everything:** `npm test`, `npx playwright test`, `npm run build` and `npm run check:repo`. Expected: all green.
- [ ] **Step 5: Commit:** `git add tests docs`, then `git commit -m "test: accessibility, console and hosts for the panel and player"`.

---

### Task 10: The real check, then the gate

- [ ] **Step 1:** The browser pane can't play Spotify: it has no Widevine (checked December 11; it reports `NotSupportedError` for `com.widevine.alpha`), so the SDK would only say "This browser can't play Spotify." John opens `http://127.0.0.1:5173` (the registered redirect URI, with `npm run dev` running) in **his own Chrome** and signs in himself. Claude reads that Chrome's console only if John agrees to Claude in Chrome; otherwise John reports what he sees.
- [ ] **Step 2:** John checks each of these:
  - his live room shows his real top artists, albums and now-playing song;
  - clicking a creature slides the room and fills the red box;
  - clicking an album lists its songs;
  - clicking a song plays it;
  - pause works;
  - Escape keeps the music going and the rug follows;
  - Sign out works.
- [ ] **Step 3:** Fix anything that differs from the spec, and add a test for each fix.
- [ ] **Step 4: Gate.** Show John screenshots at desktop and phone width, for both the demo and the live room. Mention:
  - songs only play for Premium accounts, and only for his 5 allowed users;
  - his login is kept in the browser's storage;
  - Spotify's 6-month sign-in limit.
  
  **John approves the round.**

## Self-review

- **Spec coverage:**

  | Spec section | Task |
  |---|---|
  | §1 decisions | 5–7 |
  | §2 look | 6, 7 |
  | §3 interaction | 6, 7 |
  | §4 sign-in and scopes | 2, 5 |
  | §5 live data | 1, 3, 5, 6 |
  | §5 demo data | 8 |
  | §6 player | 7 |
  | §7 messages | 3, 5–7 |
  | §8 rules | Task 0, Global Constraints |
  | §9 testing | every task, plus 9 and 10 |
  | §10 out of scope | not built |
  | §11 risks | Tasks 0 and 10 |

- **Spec changes made with this plan** (already written into the spec): album box covers are buttons, with their names as the links; two added messages; the real playback check happens in John's own Chrome.
- **Names and types:**
  - `Source`, `Playback`, `PlayState`, `Problem`, `ApiError.kind`, `Rug`, `mountRoom`, `mountPanel(layout, source)` (from Task 7), `mountPlayer(host, playback)` with `show` and `fail`, `guard`, `createPlayback(api, token)` and `tokenSource(store, clientId, fetchFn?, now?)` are used the same way everywhere.
  - Test hooks: `#now`, `.side`, `.albums`, `.releases`, `.release`, `.tracks`, `.progress`, `.frame.top` and `.fan`.
