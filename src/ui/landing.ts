import snapshot from '../demo/snapshot.json';
import { startSignIn } from '../spotify/signin';
import { loadTokens } from '../spotify/session';
import { isProblem, messageFor } from './messages';
import { setWallpaper } from './wallpaper';
import { CREATURES } from '../room/creatures';
import { paint } from '../room/render';
import { buildScene } from '../room/scene';
import { loadSheets } from '../room/skeleton';
import { TITLE } from '../room/title';
import logoUrl from '../assets/spotify/logo-white.svg';

export function mountLanding(el: HTMLElement, note: string | null) {
  const signedIn = loadTokens() !== null;
  const names = snapshot.artists.slice(0, 5).map((a) => a.name);
  el.innerHTML = `<div class="landing"><div class="pitch">
    <h1 class="sr-only">Chill Session</h1>
    <pre class="title" aria-hidden="true">${TITLE.join('\n')}</pre>
    <p class="say">A room made of your Spotify taste.</p>
    ${isProblem(note) ? `<p class="alert" role="alert">${messageFor(note)}</p>` : ''}
    <div class="row">${signedIn ? '<a class="button primary" href="?room=me">Open your room</a>' : '<button type="button" class="primary">Connect Spotify</button>'}
    <a class="button" href="?room=demo">Peek at John's room</a></div>
    <img class="logo" src="${logoUrl}" alt="Spotify" width="128"></div>
    <div class="preview"><canvas width="1120" height="980" role="img"></canvas></div></div>`;
  el.querySelector('button')?.addEventListener('click', () => { void startSignIn(); });
  setWallpaper(names);
  const canvas = el.querySelector('canvas')!;
  canvas.setAttribute('aria-label', `John's room: a dancing skeleton and creatures named ${names.join(', ')}.`);
  void loadSheets().then((sheets) => paint(canvas.getContext('2d')!, buildScene({ fans: names, track: null, covers: 3, step: 1 }), sheets, CREATURES.slice(0, names.length), null, null));
}
