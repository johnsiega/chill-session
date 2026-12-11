import './ui/room.css';
import snapshot from './demo/snapshot.json';
import type { RoomModel } from './data/types';
import { demoAlbums, demoSource } from './demo/source';
import { loadTokens } from './spotify/session';
import { finishSignIn } from './spotify/signin';
import { mountLanding } from './ui/landing';
import { mountRoom } from './ui/room';

const app = document.querySelector<HTMLElement>('#app')!;
const q = new URLSearchParams(location.search);
const base = import.meta.env.BASE_URL;

if (import.meta.env.DEV && location.pathname.endsWith('/save-demo')) {
  void import('./dev/saveDemo').then((m) => m.saveDemo(app));
} else if (location.pathname.endsWith('/callback')) {
  finishSignIn(new URL(location.href))
    .then(() => location.replace(`${base}?room=me`), () => location.replace(`${base}?note=failed`));
} else if (q.get('room') === 'demo') {
  const demo = snapshot as unknown as RoomModel;
  void mountRoom(app, demo, demoSource, { key: 'chill-session.arrangement.demo', topArtists: demo.artists, topAlbums: demoAlbums(demo.albums) });
} else if (q.get('room') === 'me' && loadTokens()) {
  import('./ui/live').then((m) => m.mountLive(app));
} else {
  mountLanding(app, q.get('note'));
}
