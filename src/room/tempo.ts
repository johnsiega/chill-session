import type { NowPlaying } from '../data/types';

const FRAMES = [0, 1, 2, 3, 4, 5, 6, 5];
const OFFSET = [0, 5, 3];

export const bpmFor = (np: NowPlaying | null) => (!np?.isPlaying ? 0 : np.tempo && np.tempo > 0 ? np.tempo : 100);
export const stepMs = (bpm: number) => 60000 / bpm / 4;

export function pose(step: number | null, actor: 0 | 1 | 2) {
  if (step === null) return { frame: 0, hop: false };
  return { frame: FRAMES[(step + OFFSET[actor]) % 8], hop: step % 4 === 0 && (actor === 0 || (step >> 2) % 2 === actor - 1) };
}
