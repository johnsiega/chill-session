import type { AlbumRef, ArtistRef, Release, Track } from '../data/types';
import type { Problem } from './messages';

export type PlayState = { trackUri: string; trackName: string; paused: boolean; position: number; duration: number };
export type Playback = { play(release: Release, track: Track): Promise<void>; toggle(): Promise<void>; onState(f: (s: PlayState | null) => void): void; onProblem(f: (p: Problem) => void): void };
export type Source = { releases(artist: ArtistRef): Promise<Release[]>; tracks(release: Release): Promise<Track[]>; playback: Playback | null; signOut?: () => void; search?: { artists(q: string): Promise<ArtistRef[]>; albums(q: string): Promise<AlbumRef[]> } };
