// src/main.ts
import './ui/room.css';
import snapshot from './demo/snapshot.json';
import type { RoomModel } from './data/types';
import { mountLanding } from './ui/landing';
import { mountDemo } from './ui/demo';

const app = document.querySelector<HTMLElement>('#app')!;

if (import.meta.env.DEV && /\/(checks|callback)$/.test(location.pathname)) {
  import('./dev/checks').then((m) => m.runChecks(app));
} else if (new URLSearchParams(location.search).get('room') === 'demo') {
  mountDemo(app, snapshot as unknown as RoomModel);
} else {
  mountLanding(app);
}
