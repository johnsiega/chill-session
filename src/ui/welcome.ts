// Plays once after sign-in: a sunbeam, the crew stepping in, then a three-card tour.
const KEY = 'chill-session.welcomed';
const CARDS = [
  "They're in your room now. Click one to open their albums and play a song.",
  'Rename or swap creatures in the roster below. Any artist on Spotify can join.',
  'Click the wall to hang any album.',
];
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);

export const welcomed = (store: Storage = localStorage) => store.getItem(KEY) !== null;

type Room = { reveal(n: number | null): void; crewCount(): number; holdsTopArtists(): boolean };

function lineFor(count: number, top: boolean) {
  if (!count) return 'Your room is empty for now.';
  if (!top) return count === 1 ? '1 creature is in your room.' : `${count} creatures are in your room.`;
  return count === 1 ? 'Your top artist from the last 6 months on Spotify.' : `Your top ${count} artists from the last 6 months on Spotify.`;
}

export function playWelcome(scene: HTMLElement, room: Room, after: () => void) {
  const count = room.crewCount();
  const col = scene.parentElement!;
  col.querySelectorAll('.welcome, .welcome-panel, .skip-intro').forEach((n) => n.remove());
  // The light lives in the stage, under the wall covers; the words sit below the room. Nothing goes over a cover.
  const layer = make('div', { className: 'welcome' });
  const panel = make('div', { className: 'welcome-panel' });
  const beam = make('pre', { className: 'beam', textContent: Array.from({ length: 48 }, (_, i) => ' '.repeat(i * 2) + '/  /  /  /  /  /  /  /').join('\n') });
  beam.setAttribute('aria-hidden', 'true');
  const line = make('p', { className: 'welcome-line' });
  line.setAttribute('role', 'status');
  const tour = make('div', { className: 'tour', hidden: true });
  tour.setAttribute('role', 'dialog');
  tour.setAttribute('aria-label', 'Welcome');
  const skipNow = make('button', { type: 'button', className: 'skip-intro', textContent: 'Skip' });
  layer.append(beam);
  panel.append(line, tour);
  scene.querySelector('.stage')!.append(layer);
  scene.after(panel);
  col.querySelector('.bar')!.append(skipNow);
  room.reveal(0);
  const timers: number[] = [];
  const later = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));
  for (let i = 1; i <= count; i++) later(2000 + 500 * i, () => room.reveal(i));
  later(2000 + 500 * count + 300, () => {
    line.textContent = lineFor(count, room.holdsTopArtists());
    show(0);
  });

  function show(n: number) {
    skipNow.remove();
    tour.hidden = false;
    const last = n === CARDS.length - 1;
    const next = make('button', { type: 'button', textContent: last ? 'Done' : 'Next' });
    next.addEventListener('click', () => (last ? end() : show(n + 1)));
    const skip = make('button', { type: 'button', textContent: 'Skip' });
    skip.addEventListener('click', end);
    tour.replaceChildren(make('p', { textContent: CARDS[n] }), next, skip);
    next.focus({ preventScroll: true });
    tour.scrollIntoView({ block: 'end' }); // as much of the room as fits stays above the card
  }
  function end() {
    timers.forEach(clearTimeout);
    layer.remove();
    panel.remove();
    skipNow.remove();
    room.reveal(null);
    localStorage.setItem(KEY, '1');
    after();
  }
  skipNow.addEventListener('click', end);
  window.scrollTo(0, 0); // a replay is clicked from below the room; Skip is up here
  skipNow.focus({ preventScroll: true });
}
