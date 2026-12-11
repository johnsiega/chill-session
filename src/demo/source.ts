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
