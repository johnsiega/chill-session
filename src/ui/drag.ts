export type Drop = { to: 'room'; slot?: number } | { to: 'roster' };

/** A press without movement is a click; dragging comes next. */
export function draggable(el: HTMLElement, _label: () => string, _onDrop: (d: Drop) => void, onClick: () => void) {
  el.addEventListener('click', onClick);
}
