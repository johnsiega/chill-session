// Who is named after whom, who is in the room, and what hangs on the wall. Pure; storage is passed in.
import { CREATURES, isCreature, type CreatureId } from '../room/creatures';
import type { Release } from './types';

export type ArtistRef = { id: string; name: string; spotifyUrl: string };
/** artists is missing on walls saved before 2026-12-12. */
export type AlbumRef = { id: string; name: string; imageUrl: string; spotifyUrl: string; artistNames: string[]; artists?: ArtistRef[] };
export type Arrangement = { names: Partial<Record<CreatureId, ArtistRef>>; room: CreatureId[]; wall: AlbumRef[] };
export type Refusal = 'full' | 'unnamed';
export const ROOM_MAX = 5;

const isArtist = (x: unknown): x is ArtistRef => !!x && ['id', 'name', 'spotifyUrl'].every((k) => typeof (x as Record<string, unknown>)[k] === 'string');

// Copies only the fields we keep, so a whole Spotify object never ends up in storage.
const artistRef = (a: ArtistRef): ArtistRef => ({ id: a.id, name: a.name, spotifyUrl: a.spotifyUrl });
const albumRef = (a: AlbumRef): AlbumRef => ({
  id: a.id, name: a.name, imageUrl: a.imageUrl, spotifyUrl: a.spotifyUrl, artistNames: [...a.artistNames],
  ...(Array.isArray(a.artists) && a.artists.length && a.artists.every(isArtist) ? { artists: a.artists.map(artistRef) } : {}),
});

/** A wall album, ready for the player. Spotify builds an album's URI from its id. */
export const toRelease = (a: AlbumRef): Release => ({
  id: a.id, name: a.name, kind: 'album', releaseDate: '', imageUrl: a.imageUrl, spotifyUrl: a.spotifyUrl, uri: `spotify:album:${a.id}`,
  artists: a.artists ?? a.artistNames.map((name) => ({ name, spotifyUrl: a.spotifyUrl })),
});

export function defaults(artists: ArtistRef[], albums: AlbumRef[]): Arrangement {
  const names: Arrangement['names'] = {};
  const room = artists.slice(0, ROOM_MAX).map((a, i) => { names[CREATURES[i]] = artistRef(a); return CREATURES[i]; });
  return { names, room, wall: albums.slice(0, 3).map(albumRef) };
}

export function nameCreature(a: Arrangement, c: CreatureId, artist: ArtistRef): Arrangement {
  const names = { ...a.names };
  let room = a.room;
  for (const k of Object.keys(names) as CreatureId[]) {
    if (k !== c && names[k]!.id === artist.id) { delete names[k]; room = room.filter((x) => x !== k); }
  }
  names[c] = artistRef(artist);
  return { ...a, names, room };
}

export function unname(a: Arrangement, c: CreatureId): Arrangement {
  const names = { ...a.names };
  delete names[c];
  return { ...a, names, room: a.room.filter((x) => x !== c) };
}

/** Adds c to the room. With a slot that holds a creature, the two swap (a roster creature takes the spot). */
export function addToRoom(a: Arrangement, c: CreatureId, slot?: number): Arrangement | Refusal {
  if (!a.names[c]) return 'unnamed';
  const room = [...a.room], from = room.indexOf(c);
  if (slot !== undefined && slot < room.length) {
    if (from === slot) return a;
    if (from >= 0) [room[from], room[slot]] = [room[slot], room[from]];
    else room[slot] = c;
    return { ...a, room };
  }
  if (from >= 0) return a;
  if (room.length >= ROOM_MAX) return 'full';
  return { ...a, room: [...room, c] };
}

export const toRoster = (a: Arrangement, c: CreatureId): Arrangement => ({ ...a, room: a.room.filter((x) => x !== c) });
export const hang = (a: Arrangement, i: number, album: AlbumRef): Arrangement => ({ ...a, wall: a.wall.map((w, j) => (j === i ? albumRef(album) : w)) });

const isAlbum = (x: unknown): x is AlbumRef => !!x && ['id', 'name', 'imageUrl', 'spotifyUrl'].every((k) => typeof (x as Record<string, unknown>)[k] === 'string') && Array.isArray((x as AlbumRef).artistNames);

/** Saved data is untrusted: keep what is valid, fall back for the rest. */
export function check(raw: unknown, fallback: Arrangement): Arrangement {
  if (!raw || typeof raw !== 'object') return fallback;
  const r = raw as { names?: unknown; room?: unknown; wall?: unknown };
  const names: Arrangement['names'] = {}, seen = new Set<string>();
  if (r.names && typeof r.names === 'object') {
    for (const [k, v] of Object.entries(r.names)) {
      if (!isCreature(k) || !isArtist(v) || seen.has(v.id)) continue;
      seen.add(v.id);
      names[k] = artistRef(v);
    }
  }
  const room = (Array.isArray(r.room) ? r.room : []).filter((c, i, all): c is CreatureId => isCreature(c) && !!names[c] && all.indexOf(c) === i).slice(0, ROOM_MAX);
  const wall = Array.isArray(r.wall) && r.wall.length === 3 && r.wall.every(isAlbum) ? r.wall.map(albumRef) : fallback.wall;
  return { names, room, wall };
}

export function loadArrangement(store: Storage, key: string, fallback: Arrangement): Arrangement {
  try {
    const raw = store.getItem(key);
    return raw === null ? fallback : check(JSON.parse(raw), fallback);
  } catch { return fallback; }
}

export const saveArrangement = (store: Storage, key: string, a: Arrangement) => store.setItem(key, JSON.stringify(a));
