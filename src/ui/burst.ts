// The stepped, star-shaped light from John's sample: drawn small, scaled up by CSS.
const BANDS = ['#a9c9dc', '#98bbd0', '#86abc2', '#7299b2', '#5d8098', '#4a6678', '#42545e', '#3a4a4e', '#324142', '#273536', '#1d2a2b', '#142021'];

export function paintBurst(canvas: HTMLCanvasElement, breath: number) {
  const w = Math.ceil(innerWidth / 6), h = Math.ceil(innerHeight / 6);
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const ctx = canvas.getContext('2d')!, step = Math.hypot(w, h) / 2 / BANDS.length, shift = Math.sin(breath) * step * 0.35;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x - w / 2, dy = y - h * 0.52, r = Math.hypot(dx, dy) * (1 - 0.13 * Math.cos(8 * Math.atan2(dy, dx)));
    ctx.fillStyle = BANDS[Math.max(0, Math.min(BANDS.length - 1, Math.floor((r + shift) / step)))];
    ctx.fillRect(x, y, 1, 1);
  }
}
