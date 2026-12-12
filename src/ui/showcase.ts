import type { Source } from './source';
import { CREATURES, spriteOf, titleOf, type CreatureId } from '../room/creatures';
import { drawCreature } from '../room/skeleton';
import { addToRoom, hang, nameCreature, toRoster, unname, type AlbumRef, type Arrangement, type ArtistRef, type Refusal } from '../data/arrangement';
import { ApiError } from '../spotify/api';
import { messageFor } from './messages';
import { draggable, type Drop } from './drag';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);
export const REFUSED: Record<Refusal, string> = { full: 'The room is full. Move a creature to the roster first.', unnamed: 'Name it after an artist first.' };

export type ShowcaseOptions = {
  sheets: Map<string, HTMLImageElement>; source: Source; topArtists: ArtistRef[]; topAlbums: AlbumRef[];
  get(): Arrangement; set(a: Arrangement): void; drop(c: CreatureId, d: Drop): void;
};

export function mountShowcase(col: HTMLElement, o: ShowcaseOptions) {
  const root = make('section', { className: 'showcase' });
  root.setAttribute('aria-labelledby', 'roster-heading');
  root.innerHTML = `<h2 id="roster-heading">Roster</h2>
    <ul class="roster" aria-labelledby="roster-heading" data-drop="roster"></ul>
    <p class="status" role="status"></p>
    <p class="credit">Creatures: little weirdos by pebonius, CC0. You: Liberated Pixel Cup skeleton and clothing by Johannes Sjölund (wulax) and contributors, CC BY-SA 3.0 / GPL 3, recoloured.</p>`;
  col.append(root);
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const roster = q('.roster'), status = q('.status');
  const dialog = make('dialog', { className: 'card' });
  dialog.setAttribute('aria-labelledby', 'card-title');
  document.body.append(dialog);
  // The browser returns focus to what opened the card; if that was redrawn meanwhile, find its replacement.
  let opener = '';
  dialog.addEventListener('close', () => { const at = document.activeElement; if (!at || at === document.body || dialog.contains(at)) [...document.querySelectorAll<HTMLElement>(opener)].find((n) => n.offsetParent)?.focus(); });

  const sprite = (c: CreatureId) => {
    const cv = make('canvas', { className: 'mini', width: 108, height: 108 });
    cv.setAttribute('aria-hidden', 'true');
    drawCreature(cv.getContext('2d')!, o.sheets.get(spriteOf(c))!, 54, 102);
    return cv;
  };
  const creatureButton = (c: CreatureId) => {
    const named = o.get().names[c];
    const b = make('button', { type: 'button', className: 'creature' });
    b.dataset.creature = c;
    b.setAttribute('aria-label', named ? `${titleOf(c)}, named after ${named.name}` : titleOf(c));
    b.append(sprite(c), make('span', { textContent: named ? named.name : titleOf(c) }));
    draggable(b, () => (named ? named.name : titleOf(c)), (d) => o.drop(c, d), () => openCard(c));
    return b;
  };

  function render() {
    roster.replaceChildren(...CREATURES.filter((c) => !o.get().room.includes(c)).map((c) => { const li = make('li'); li.append(creatureButton(c)); return li; }));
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
    opener = `[data-creature="${c}"]`;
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
    opener = `[data-swap="${i}"]`;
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

  return { render, openCard, openWall, say: (t: string) => { status.textContent = t; } };
}
