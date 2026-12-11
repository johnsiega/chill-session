export type Drop = { to: 'room'; slot?: number } | { to: 'roster' };

/** Mouse drag with a typed label following the pointer; a press without movement stays a click.
 *  shortcut: touch screens scroll instead of dragging; phones use the creature card's buttons. */
export function draggable(el: HTMLElement, label: () => string, onDrop: (d: Drop) => void, onClick: () => void) {
  let dragged = false;
  el.addEventListener('click', () => { if (dragged) { dragged = false; return; } onClick(); });
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    dragged = false;
    const x0 = e.clientX, y0 = e.clientY;
    let ghost: HTMLElement | null = null;
    const move = (m: PointerEvent) => {
      if (!ghost) {
        if (Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
        ghost = Object.assign(document.createElement('div'), { className: 'ghost', textContent: `[ ${label()} ]` });
        ghost.setAttribute('aria-hidden', 'true');
        document.body.append(ghost);
      }
      Object.assign(ghost.style, { left: `${m.clientX + 10}px`, top: `${m.clientY + 10}px` });
    };
    const end = (u: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (!ghost) return;
      ghost.remove();
      dragged = true;
      if (u.type === 'pointercancel') return;
      const hit = document.elementFromPoint(u.clientX, u.clientY)?.closest<HTMLElement>('[data-drop]');
      if (!hit) return;
      onDrop(hit.dataset.drop === 'roster' ? { to: 'roster' } : { to: 'room', slot: hit.dataset.slot === undefined ? undefined : Number(hit.dataset.slot) });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });
}
