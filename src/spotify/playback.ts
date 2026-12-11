// Wraps Spotify's Web Playback SDK: this browser becomes a Spotify device named "Chill Session".
import type { Api } from './api';
import type { Playback, PlayState } from '../ui/source';
import type { Problem } from '../ui/messages';

type SdkState = { paused: boolean; position: number; duration: number; track_window: { current_track: { uri: string; name: string } | null } } | null;
type SdkPlayer = { addListener(e: string, f: (d: never) => void): boolean; connect(): Promise<boolean>; activateElement(): Promise<void>; togglePlay(): Promise<void> };
declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: { Player: new (o: { name: string; getOAuthToken(cb: (t: string) => void): void; volume?: number }) => SdkPlayer };
  }
}

export const SDK_URL = 'https://sdk.scdn.co/spotify-player.js';

export function createPlayback(api: Api, token: () => Promise<string>): Playback {
  const onState: ((s: PlayState | null) => void)[] = [];
  const onProblem: ((p: Problem) => void)[] = [];
  let last: Problem | null = null;
  const problem = (p: Problem) => { last = p; onProblem.forEach((f) => f(p)); };
  let player: SdkPlayer | null = null;

  const device = new Promise<string>((resolve) => {
    window.onSpotifyWebPlaybackSDKReady = () => {
      const p = new window.Spotify!.Player({ name: 'Chill Session', volume: 0.8, getOAuthToken: (cb) => { token().then(cb, () => problem('signed-out')); } });
      p.addListener('ready', ({ device_id }: { device_id: string }) => resolve(device_id));
      p.addListener('account_error', () => problem('premium'));
      p.addListener('initialization_error', () => problem('unsupported'));
      p.addListener('authentication_error', () => problem('signed-out'));
      p.addListener('playback_error', () => problem('failed'));
      p.addListener('player_state_changed', (s: SdkState) => {
        const t = s?.track_window.current_track;
        const state = s && t ? { trackUri: t.uri, trackName: t.name, paused: s.paused, position: s.position, duration: s.duration } : null;
        onState.forEach((f) => f(state));
      });
      player = p;
      void p.connect();
    };
  });
  const script = Object.assign(document.createElement('script'), { src: SDK_URL });
  script.addEventListener('error', () => problem('unsupported'));
  document.head.append(script);

  return {
    async play(release, track) {
      void player?.activateElement(); // inside the click, before any await: browsers only allow sound after a gesture
      await api.put(`/me/player/play?device_id=${encodeURIComponent(await device)}`, { context_uri: release.uri, offset: { uri: track.uri } });
    },
    async toggle() { await player?.togglePlay(); },
    onState: (f) => { onState.push(f); },
    onProblem: (f) => { onProblem.push(f); if (last) f(last); },
  };
}
