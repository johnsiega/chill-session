// DEV only: while John is signed in, fetch the demo artists' releases and songs once, for src/demo/discography.json.
import snapshot from '../demo/snapshot.json';
import { CLIENT_ID } from '../spotify/config';
import { createApi } from '../spotify/api';
import { tokenSource } from '../spotify/session';
import { toReleases, toTracks, type SAlbum, type STrack } from '../data/live';
import type { Release, Track } from '../data/types';

export async function saveDemo(app: HTMLElement) {
  app.innerHTML = '<h1>Save demo discographies</h1><p id="status">Working…</p><p id="out"></p>';
  const status = app.querySelector('#status')!, end = app.querySelector('#out')!;
  const api = createApi(tokenSource(localStorage, CLIENT_ID));
  const out: Record<string, { releases: Release[]; tracks: Record<string, Track[]> }> = {};
  let requests = 0;
  try {
  for (const a of snapshot.artists) {
    const releases = toReleases(await api.all<SAlbum>(`/artists/${a.id}/albums?include_groups=album,single&limit=10`));
    const tracks: Record<string, Track[]> = {};
    for (const r of releases) {
      tracks[r.id] = toTracks(await api.all<STrack>(`/albums/${r.id}/tracks?limit=50`));
      requests++;
      await new Promise((done) => setTimeout(done, 200)); // go easy on Spotify's rate limit
    }
    out[a.id] = { releases, tracks };
    status.textContent = `${a.name}: ${releases.length} releases (${requests} album requests so far)`;
  }
  const file = new Blob([JSON.stringify(out)], { type: 'application/json' });
  end.append(Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: 'discography.json', textContent: 'Download discography.json' }));
  status.textContent = `Done: ${requests} album requests.`;
  } catch (e) {
    status.textContent = `Stopped after ${requests} album requests: ${e}. Sign in first, or wait a minute and reload.`;
  }
}
