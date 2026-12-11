import type { Source } from './source';
import type { Member } from './room';
import { CREATURES, spriteOf, titleOf, type CreatureId } from '../room/creatures';
import { drawCreature } from '../room/skeleton';
import { addToRoom, hang, nameCreature, toRoster, unname, ROOM_MAX, type AlbumRef, type Arrangement, type ArtistRef, type Refusal } from '../data/arrangement';
import { ApiError } from '../spotify/api';
import { messageFor } from './messages';
import { draggable, type Drop } from './drag';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);
export const REFUSED: Record<Refusal, string> = { full: 'The room is full. Move a creature to the roster first.', unnamed: 'Name it after an artist first.' };

export type ShowcaseOptions = {
  sheets: Map<string, HTMLImageElement>; source: Source; topArtists: ArtistRef[]; topAlbums: AlbumRef[];
  get(): Arrangement; set(a: Arrangement): void; openCrate(m: Member): void; drop(c: CreatureId, d: Drop): void;
};

export function mountShowcase(col: HTMLElement, o: ShowcaseOptions) {
  const root = make('section', { className: 'showcase' });
  root.setAttribute('aria-label', 'Showcase');
  root.innerHTML = `<h2 id="room-heading">Your room <span class="count"></span></h2>
    <ul class="crew" aria-labelledby="room-heading"></ul>
    <h2 id="roster-heading">Roster</h2>
    <ul class="roster" aria-labelledby="roster-heading" data-drop="roster"></ul>
    <h2 id="wall-heading">On the wall</h2>
    <ul class="wall-row" aria-labelledby="wall-heading"></ul>
    <p class="status" role="status"></p>
    <p class="credit">Creatures: little weirdos by pebonius, CC0. You: Liberated Pixel Cup skeleton and clothing by Johannes Sjölund (wulax) and contributors, CC BY-SA 3.0 / GPL 3, recoloured.</p>`;
  col.append(root);
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const crew = q('.crew'), roster = q('.roster'), wallRow = q('.wall-row'), status = q('.status'), count = q('.count');
  // The room list's accessible name must not change as the count does.
  crew.setAttribute('aria-labelledby', 'room-name');
  const roomName = make('span', { id: 'room-name', textContent: 'Your room' });
  q('#room-heading').replaceChildren(roomName, ' ', count);
  const dialog = make('dialog', { className: 'card' });
  dialog.setAttribute('aria-labelledby', 'card-title');
  document.body.append(dialog);
  let back = () => {};
  dialog.addEventListener('close', () => back());

  const sprite = (c: CreatureId) => {
    const cv = make('canvas', { className: 'mini', width: 44, height: 44 });
    cv.setAttribute('aria-hidden', 'true');
    drawCreature(cv.getContext('2d')!, o.sheets.get(spriteOf(c))!, 22, 40, 1);
    return cv;
  };
  const creatureButton = (c: CreatureId) => {
    const named = o.get().names[c];
    const b = make('button', { type: 'button', className: 'creature' });
    b.dataset.creature = c;
    b.setAttribute('aria-label', named ? `${titleOf(c)}, named after ${named.name}` : titleOf(c));
    // In the room the artist button below already says the name.
    b.append(sprite(c), make('span', { textContent: named && !o.get().room.includes(c) ? named.name : titleOf(c) }));
    draggable(b, () => (named ? named.name : titleOf(c)), (d) => o.drop(c, d), () => openCard(c));
    return b;
  };

  function render() {
    const a = o.get();
    count.textContent = `${a.room.length} of ${ROOM_MAX}`;
    crew.replaceChildren(...Array.from({ length: ROOM_MAX }, (_, i) => {
      const li = make('li');
      li.dataset.drop = 'room';
      li.dataset.slot = String(i);
      const c = a.room[i];
      if (!c) { li.className = 'empty'; li.append(make('span', { textContent: 'empty' })); return li; }
      const artist = a.names[c]!;
      const open = make('button', { type: 'button', className: 'artist', textContent: artist.name });
      open.dataset.artist = artist.id;
      open.addEventListener('click', () => o.openCrate({ creature: c, artist }));
      li.append(creatureButton(c), open);
      return li;
    }));
    roster.replaceChildren(...CREATURES.filter((c) => !a.room.includes(c)).map((c) => { const li = make('li'); li.append(creatureButton(c)); return li; }));
    wallRow.replaceChildren(...a.wall.map((al, i) => {
      const li = make('li');
      const swap = make('button', { type: 'button', textContent: 'Swap' });
      swap.setAttribute('aria-label', `Swap ${al.name} on the wall`);
      swap.addEventListener('click', () => openWall(i));
      li.append(make('img', { src: al.imageUrl, alt: '' }), make('a', { href: al.spotifyUrl, textContent: al.name }), swap);
      return li;
    }));
  }

  function searchForm(label: string, msg: HTMLElement, run: (q: string) => Promise<void>) {
    const form = make('form', { className: 'search' });
    const can = !!o.source.search;
    const input = document.createElement('input'); // make() on an input overflows TypeScript's union limit
    input.type = 'search';
    input.name = 'q';
    input.disabled = !can;
    const lab = make('label');
    lab.append(can ? label : 'Sign in to search Spotify', input);
    form.append(lab, make('button', { type: 'submit', textContent: 'Search', disabled: !can }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (text.length < 2) { msg.textContent = 'Type at least 2 letters.'; return; }
      msg.textContent = 'Searching…';
      try { await run(text); msg.textContent = ''; } catch (err) { msg.textContent = messageFor(err instanceof ApiError ? err.kind : 'failed'); }
    });
    return form;
  }
  const closeButton = () => { const b = make('button', { type: 'button', textContent: 'Close' }); b.addEventListener('click', () => dialog.close()); return b; };

  function openCard(c: CreatureId) {
    back = () => root.querySelector<HTMLElement>(`[data-creature="${c}"]`)?.focus();
    const fill = (said = '') => {
      const a = o.get(), named = a.names[c], inRoom = a.room.includes(c);
      const msg = make('p', { className: 'msg', textContent: said });
      msg.setAttribute('role', 'status');
      const h = make('h2', { id: 'card-title', tabIndex: -1, textContent: titleOf(c) });
      const picks = (artists: ArtistRef[]) => {
        const ul = make('ul', { className: 'picks' });
        for (const ar of artists) {
          const b = make('button', { type: 'button', textContent: ar.name });
          b.setAttribute('aria-pressed', String(named?.id === ar.id));
          b.addEventListener('click', () => { o.set(nameCreature(o.get(), c, ar)); fill(`Named after ${ar.name}.`); });
          const li = make('li'); li.append(b); ul.append(li);
        }
        return ul;
      };
      const results = make('div', { className: 'results' });
      const act = (label: string, disabled: boolean, run: () => Arrangement | Refusal) => {
        const b = make('button', { type: 'button', textContent: label, disabled });
        b.addEventListener('click', () => { const r = run(); if (typeof r === 'string') { msg.textContent = REFUSED[r]; return; } o.set(r); fill(); });
        return b;
      };
      const actions = make('div', { className: 'actions' });
      actions.append(
        act('Add to room', inRoom || !named, () => addToRoom(o.get(), c)),
        act('Back to roster', !inRoom, () => toRoster(o.get(), c)),
        act('Remove name', !named, () => unname(o.get(), c)),
        closeButton(),
      );
      dialog.replaceChildren(h, make('p', { textContent: named ? `Named after ${named.name}.` : 'No name yet.' }), make('h3', { textContent: 'Your top artists' }), picks(o.topArtists),
        searchForm('Search Spotify for an artist', msg, async (text) => { const found = await o.source.search!.artists(text); results.replaceChildren(found.length ? picks(found) : make('p', { textContent: 'No artists found.' })); }),
        results, actions, msg);
      h.focus();
    };
    dialog.replaceChildren();
    dialog.showModal();
    fill();
  }

  function openWall(i: number) {
    back = () => root.querySelectorAll<HTMLElement>('.wall-row button')[i]?.focus();
    const msg = make('p', { className: 'msg' });
    msg.setAttribute('role', 'status');
    const picks = (albums: AlbumRef[]) => {
      const ul = make('ul', { className: 'album-picks' });
      for (const al of albums) {
        const b = make('button', { type: 'button', className: 'album-pick' });
        b.setAttribute('aria-label', `Hang ${al.name}`);
        b.append(make('img', { src: al.imageUrl, alt: '' }), make('span', { textContent: al.name }));
        b.addEventListener('click', () => { o.set(hang(o.get(), i, al)); dialog.close(); });
        const li = make('li');
        li.append(b, make('a', { href: al.spotifyUrl, textContent: 'Open in Spotify' }));
        ul.append(li);
      }
      return ul;
    };
    const results = make('div', { className: 'results' });
    const h = make('h2', { id: 'card-title', tabIndex: -1, textContent: `Frame ${i + 1} on the wall` });
    dialog.replaceChildren(h, make('p', { textContent: `Now: ${o.get().wall[i]?.name ?? 'empty'}.` }), make('h3', { textContent: 'Your top albums' }), picks(o.topAlbums),
      searchForm('Search Spotify for an album', msg, async (text) => { const found = await o.source.search!.albums(text); results.replaceChildren(found.length ? picks(found) : make('p', { textContent: 'No albums found.' })); }),
      results, msg, closeButton());
    dialog.showModal();
    h.focus();
  }

  return { render, openWall, say: (t: string) => { status.textContent = t; } };
}
