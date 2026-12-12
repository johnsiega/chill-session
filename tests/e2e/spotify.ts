// Stands in for every Spotify host: sign-in, the token endpoint, the Web API and the Web Playback SDK.
import { expect, type Page } from '@playwright/test';
import { stubNetwork } from './helpers';

const link = (kind: string, id: string) => ({ external_urls: { spotify: `https://open.spotify.com/${kind}/${id}` } });
const img = (id: string) => [{ url: `https://i.scdn.co/image/${id}` }];
const ref = { id: 'ar1', name: 'Ada Loop', ...link('artist', 'ar1') };
export const ARTISTS = ['Ada Loop', 'Bo Static', 'Cy Tape', 'Di Reverb', 'Ed Fader'].map((name, i) => ({ id: `ar${i + 1}`, name, genres: [], images: img(`ar${i + 1}`), ...link('artist', `ar${i + 1}`) }));
const album = (id: string, name: string, type: string, date: string) => ({ id, name, album_type: type, release_date: date, images: img(id), uri: `spotify:album:${id}`, artists: [ref], ...link('album', id) });
export const RELEASES = [album('al1', 'First Light', 'album', '2018-03-02'), album('al2', 'Second Wind', 'album', '2022-09-09'), album('sg1', 'Night Bus', 'single', '2023-01-20'), album('cp1', 'Best Of', 'compilation', '2024-01-01')];
const track = (id: string, name: string, n: number, al?: ReturnType<typeof album>) => ({ id, name, track_number: n, duration_ms: 185_000, uri: `spotify:track:${id}`, artists: [ref], ...link('track', id), ...(al ? { album: al } : {}) });
export const TRACKS = [track('tr1', 'Opening', 1), track('tr2', 'Halfway', 2), track('tr3', 'Closing', 3)];
const TOP = [track('tt1', 'Hit One', 1, RELEASES[1]), track('tt2', 'Hit Two', 2, RELEASES[1]), track('tt3', 'Hit Three', 1, RELEASES[0]), track('tt4', 'Hit Four', 1, RELEASES[2]), track('tt5', 'Hit Five', 1, RELEASES[3])];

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

export type StubOptions = { signedIn?: boolean; expired?: boolean; refresh?: 'ok' | 'invalid_grant'; nowPlaying?: 'song' | null; sdk?: 'premium' | 'free'; fail?: Record<string, { status: number; body?: unknown }>; welcome?: boolean };

export async function stubSpotify(page: Page, o: StubOptions = {}) {
  await stubNetwork(page);
  if (!o.welcome) await page.addInitScript(() => localStorage.setItem('chill-session.welcomed', '1'));
  const plays: { device: string | null; body: unknown }[] = [];
  const searches: string[] = [];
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
    if (p === '/search') {
      searches.push(u.search);
      return u.searchParams.get('type') === 'artist'
        ? r.fulfill({ json: { artists: { items: [{ id: 'ar9', name: 'Gil Scott', genres: [], images: img('ar9'), ...link('artist', 'ar9') }], next: null } } })
        : r.fulfill({ json: { albums: { items: [album('sr1', 'Search Result', 'album', '2020-01-01')], next: null } } });
    }
    return r.fulfill({ status: 404, json: {} });
  });
  await page.route('https://sdk.scdn.co/spotify-player.js', (r) => r.fulfill({ contentType: 'text/javascript', body: fakeSdk(o.sdk ?? 'premium') }));
  return { plays, searches };
}

/** Clicks a record in the open crate, going to its tab first if needed. Its songs load at once. */
export async function load(page: Page, name: string) {
  const single = RELEASES.some((r) => r.name === name && r.album_type === 'single');
  await expect(page.locator('.spine').first()).toBeVisible();
  await page.getByRole('button', { name: single ? 'Singles and EPs' : 'Albums', exact: true }).click();
  await page.locator('.spine', { hasText: name }).click();
}
