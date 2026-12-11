// Real typed characters for frames and progress. attachFrame is the only DOM part.
export function frame(cols: number, rows: number, h: string, v: string) {
  if (cols < 2 || rows < 2) return { top: '', bottom: '', side: '' };
  const edge = '+' + h.repeat(cols).slice(0, cols - 2) + '+';
  return { top: edge, bottom: edge, side: Array(rows - 2).fill(v).join('\n') };
}

export function bar(position: number, duration: number, width = 10) {
  const done = duration > 0 ? Math.min(width, Math.max(0, Math.round((position / duration) * width))) : 0;
  return '='.repeat(done) + '-'.repeat(width - done);
}

export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Draws a typed frame around `box`, redrawn to fit whenever the box changes size. */
export function attachFrame(box: HTMLElement, h: string, v: string) {
  const part = (cls: string) => {
    const s = document.createElement('span');
    s.className = `frame ${cls}`;
    s.setAttribute('aria-hidden', 'true');
    box.append(s);
    return s;
  };
  const [top, bottom, left, right, probe] = ['top', 'bottom', 'left', 'right', 'probe'].map(part);
  probe.textContent = 'MMMMMMMMMM';
  new ResizeObserver(() => {
    const cw = probe.getBoundingClientRect().width / 10, lh = parseFloat(getComputedStyle(box).lineHeight);
    if (!cw || !lh) return;
    const f = frame(Math.floor(box.clientWidth / cw), Math.floor(box.clientHeight / lh), h, v);
    top.textContent = bottom.textContent = f.top;
    left.textContent = right.textContent = f.side;
  }).observe(box);
}
