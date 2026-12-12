// Spotify's JSON stops here: everything after this uses our own types.
import type { Album, AlbumRef, Artist, ArtistRef, NowPlaying, Release, Track } from './types';

type Link = { external_urls: { spotify: string } };
export type SArtistRef = Link & { id: string; name: string };
export type SArtist = SArtistRef & { genres?: string[]; images?: { url: string }[] };
export type SAlbum = Link & { id: string; name: string; album_type: string; release_date: string; images: { url: string }[]; uri: string; artists: SArtistRef[] };
export type STrack = Link & { id: string; name: string; track_number: number; duration_ms: number; uri: string; artists: SArtistRef[]; album?: SAlbum };
export type SNowPlaying = { is_playing: boolean; item: STrack | null } | null;

export function toArtists(items: SArtist[], top: STrack[]): Artist[] {
  return items.map((a, i) => ({
    id: a.id, name: a.name, genres: a.genres ?? [], rank: i + 1,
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
    else seen.set(al.id, { id: al.id, name: al.name, artistNames: al.artists.map((x) => x.name), artists: toArtistRefs(al.artists), imageUrl: al.images[0].url, spotifyUrl: al.external_urls.spotify, trackCount: 1, bestRank: i + 1 });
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

export const toArtistRefs = (items: SArtistRef[]): ArtistRef[] => items.map((a) => ({ id: a.id, name: a.name, spotifyUrl: a.external_urls.spotify }));
export const toAlbumRefs = (items: SAlbum[]): AlbumRef[] => items.filter((a) => a.images[0]).map((a) => ({ id: a.id, name: a.name, imageUrl: a.images[0].url, spotifyUrl: a.external_urls.spotify, artistNames: a.artists.map((x) => x.name), artists: toArtistRefs(a.artists) }));
