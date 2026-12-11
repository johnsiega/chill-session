// src/ui/inventory.ts
import type { Artist, RoomModel } from '../data/types';
import { CELL, project } from '../room/grid';
import { FAN_SPOTS } from '../room/scene';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);

export function mountInventory(el: HTMLElement, stage: HTMLElement, model: RoomModel, open: (a: Artist) => void) {
  const list = make('ul', { className: 'inventory' });
  list.setAttribute('aria-label', 'Room inventory');
  for (const a of model.artists) {
    const button = make('button', { type: 'button', textContent: a.name });
    button.dataset.artist = a.id;
    button.addEventListener('click', () => open(a));
    const li = make('li'); li.append(button); list.append(li);
  }
  for (const album of model.albums) {
    const li = make('li'); li.append(make('a', { href: album.spotifyUrl, textContent: album.name })); list.append(li);
  }

  // Mouse targets over the fans; keyboard and screen readers use the inventory.
  model.artists.slice(0, FAN_SPOTS.length).forEach((a, n) => {
    const [c, r] = project(...FAN_SPOTS[n]);
    const hit = make('button', { type: 'button', className: 'fan', tabIndex: -1 });
    hit.setAttribute('aria-hidden', 'true');
    hit.style.left = `${c * CELL.w - 50}px`;
    hit.style.top = `${r * CELL.h - 100}px`;
    hit.addEventListener('click', () => open(a));
    stage.append(hit);
  });

  el.append(list);
}
