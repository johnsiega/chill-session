import type { ArtistRef } from './arrangement';

// The contracts from docs/DEVELOPMENT_PROCESS.md §6. Everything Spotify-shaped stops here.
export type KitId = 'rowdy' | 'cozy-chaos';
export type Album = { id: string; name: string; artistNames: string[]; artists?: ArtistRef[]; imageUrl: string; spotifyUrl: string; trackCount: number; bestRank: number };
export type Artist = { id: string; name: string; genres: string[]; rank: number; imageUrl?: string; spotifyUrl: string; topTrackNames: string[] };
export type NowPlaying = { trackName: string; artistNames: string[]; album: Pick<Album, 'name' | 'imageUrl' | 'spotifyUrl'>; isPlaying: boolean; tempo?: number; energy?: number };
export type RoomModel = { owner: { displayName: string; isDemo: boolean }; kit: KitId | null; albums: Album[]; artists: Artist[]; nowPlaying: NowPlaying | null };
export type AssetRecord = { file: string; kit: KitId | 'core'; kind: 'mascot' | 'npc' | 'prop'; promptVersion: string; model: string; cost: number; approved: boolean; slot?: Slot };
// px of the shipped PNG; angle is degrees clockwise about the rect's centre
export type Slot = { x: number; y: number; w: number; h: number; angle: number };
export type Release = { id: string; name: string; kind: 'album' | 'single'; releaseDate: string; imageUrl: string; spotifyUrl: string; uri: string; artists: { name: string; spotifyUrl: string }[] };
export type Track = { id: string; name: string; number: number; durationMs: number; uri: string; spotifyUrl: string };
export type { ArtistRef, AlbumRef } from './arrangement';
