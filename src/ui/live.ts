import { CLIENT_ID } from '../spotify/config';
import { createApi, ApiError } from '../spotify/api';
import { tokenSource, signOut } from '../spotify/session';
import { createPlayback } from '../spotify/playback';
import { loadRoom } from '../data/load';
import type { Release, RoomModel, Track } from '../data/types';
import { toAlbumRefs, toArtistRefs, toNowPlaying, toReleases, toTracks, type SAlbum, type SArtist, type STrack, type SNowPlaying } from '../data/live';
import { mountRoom } from './room';
import { playWelcome, welcomed } from './welcome';
import { CREATURES } from '../room/creatures';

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
  const playback = createPlayback(api, tokens.get);
  playback.onProblem((p) => { if (p === 'signed-out') { signOut(); home('signed-out'); } });
  const guarded = { ...playback, play: (r: Release, t: Track) => guard(playback.play(r, t)) };
  const room = await mountRoom(app, model, {
    releases: (a) => guard(api.all<SAlbum>(`/artists/${a.id}/albums?include_groups=album,single&limit=10`)).then(toReleases),
    tracks: (r) => guard(api.all<STrack>(`/albums/${r.id}/tracks?limit=50`)).then(toTracks),
    playback: guarded,
    search: {
      artists: (q) => guard(api.get<{ artists: { items: SArtist[] } }>(`/search?type=artist&limit=10&q=${encodeURIComponent(q)}`)).then((b) => toArtistRefs(b?.artists.items ?? [])),
      albums: (q) => guard(api.get<{ albums: { items: SAlbum[] } }>(`/search?type=album&limit=10&q=${encodeURIComponent(q)}`)).then((b) => toAlbumRefs(b?.albums.items ?? [])),
    },
    signOut: () => { signOut(); home(); },
  }, { key: 'chill-session.arrangement.me', topArtists: model.artists, topAlbums: model.albums });
  // your Spotify top artists, whoever is in the room now, so "top 5" stays true on a replay
  const artists = model.artists.slice(0, 5);
  const welcome = () => {
    room.closePanel();
    const crew = artists.map((x, i) => ({ name: x.name, creature: room.creatureFor(x.id) ?? CREATURES[i] }));
    playWelcome(app, crew, room.sheets, (walkedIn) => {
      if (walkedIn) void import('./tour').then((m) => m.startTour(room.closePanel));
      else app.querySelector<HTMLElement>('.bar button')?.focus();
    });
  };
  if (artists.length) {
    const again = Object.assign(document.createElement('button'), { type: 'button', className: 'again', textContent: 'Show the welcome' });
    again.addEventListener('click', welcome);
    app.querySelector('.showcase')!.before(again);
    if (!welcomed()) welcome();
  }
  window.setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    guard(api.get<SNowPlaying>('/me/player/currently-playing')).then((b) => room.setNowPlaying(toNowPlaying(b)), () => {}); // the rug keeps its last song on a failed check
  }, 15_000);
}
