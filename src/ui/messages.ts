import type { ApiErrorKind } from '../spotify/api';

export type Problem = ApiErrorKind | 'unsupported' | 'demo';
const TEXT: Record<Problem, string> = {
  'invite-only': 'This room is invite-only. Ask John to add your Spotify account.',
  premium: 'Playing here needs Spotify Premium.',
  quota: "Spotify's limit for this app is used up. Try again later.",
  'signed-out': 'Sign in again.',
  demo: 'Sign in with Spotify Premium to play.',
  failed: "Spotify didn't answer. Try again later.",
  unsupported: "This browser can't play Spotify.",
};
export const messageFor = (p: Problem) => TEXT[p];
export const isProblem = (s: string | null): s is Problem => s !== null && Object.hasOwn(TEXT, s);
