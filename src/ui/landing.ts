import { startSignIn } from '../spotify/signin';
import { loadTokens } from '../spotify/session';
import { isProblem, messageFor } from './messages';

export function mountLanding(el: HTMLElement, note: string | null) {
  const signedIn = loadTokens() !== null;
  el.innerHTML = `<div class="landing"><h1>Chill Session</h1>
    ${isProblem(note) ? `<p role="alert">${messageFor(note)}</p>` : ''}
    <a href="?room=demo">Peek at John's room</a>
    ${signedIn ? '<a href="?room=me">Open your room</a>' : '<button type="button">Connect Spotify</button>'}</div>`;
  el.querySelector('.landing button')?.addEventListener('click', () => { void startSignIn(); });
}
