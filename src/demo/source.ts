import data from './discography.json';
import snapshot from './snapshot.json';
import type { AlbumRef, Release, Track } from '../data/types';
import type { Source } from '../ui/source';

type Saved = Record<string, { releases: Release[]; tracks: Record<string, Track[]> }>;
const saved = data as unknown as Saved;

export const demoSource: Source = {
  releases: async (a) => saved[a.id]?.releases ?? [],
  tracks: async (r) => Object.values(saved).find((s) => s.tracks[r.id])?.tracks[r.id] ?? [],
  playback: null,
};

/** The demo's wall choices: its top albums, then every saved release, without repeats. */
export function demoAlbums(top: AlbumRef[]): AlbumRef[] {
  const all = [...top, ...Object.values(saved).flatMap((s) => s.releases.map((r) => ({ id: r.id, name: r.name, imageUrl: r.imageUrl, spotifyUrl: r.spotifyUrl, artistNames: r.artists.map((a) => a.name) })))];
  const known = (a: AlbumRef) => snapshot.artists.filter((x) => a.artistNames.includes(x.name)).map(({ id, name, spotifyUrl }) => ({ id, name, spotifyUrl }));
  return all.filter((a, i) => all.findIndex((b) => b.id === a.id) === i).map((a) => ({ ...a, artists: known(a) }));
}
