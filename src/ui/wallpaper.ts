import { wallpaperRow } from '../room/scene';

/** Artist names behind the whole page. */
export function setWallpaper(names: string[]) {
  let wall = document.querySelector<HTMLElement>('#wall');
  if (!wall) {
    wall = Object.assign(document.createElement('pre'), { id: 'wall' });
    wall.setAttribute('aria-hidden', 'true');
    document.body.prepend(wall);
  }
  // sized to the screen, so resizing the window never uncovers an edge
  const rows = Math.ceil(screen.height / 42) + 2, cols = Math.ceil(screen.width / 7);
  wall.textContent = names.length ? Array.from({ length: rows }, (_, r) => wallpaperRow(names, r, 0, cols)).join('\n') : '';
}
