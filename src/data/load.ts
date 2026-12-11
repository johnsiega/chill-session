import type { Api } from '../spotify/api';
import type { RoomModel } from './types';
import { toArtists, rankAlbums, toNowPlaying, type SArtist, type STrack, type SNowPlaying } from './live';

export async function loadRoom(api: Api): Promise<RoomModel> {
  const [me, artists, top, playing] = await Promise.all([
    api.get<{ display_name: string | null }>('/me'),
    api.get<{ items: SArtist[] }>('/me/top/artists?limit=20&time_range=medium_term'),
    api.get<{ items: STrack[] }>('/me/top/tracks?limit=50&time_range=medium_term'),
    api.get<SNowPlaying>('/me/player/currently-playing'),
  ]);
  const tracks = top?.items ?? [];
  return { owner: { displayName: me?.display_name || 'You', isDemo: false }, kit: null, artists: toArtists(artists?.items ?? [], tracks), albums: rankAlbums(tracks, Infinity), nowPlaying: toNowPlaying(playing) };
}
