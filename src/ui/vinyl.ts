// Our own 8-bit record, drawn in code. It is never album art and never goes over a cover.
export const VINYL = 24;

export function vinylPixels(size: number, angle: number): (string | null)[] {
  const out: (string | null)[] = [], c = (size - 1) / 2, R = size / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
    if (d > R - 0.5) out.push(null);
    else if (d < 1) out.push('#ffffff');
    else if (d < R * 0.3) out.push('#ff3b30');
    else {
      const off = Math.abs(((((Math.atan2(dy, dx) - angle) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
      out.push(off < 0.35 ? '#5a5a5a' : Math.floor(d) % 2 ? '#3a3a3a' : '#1a1a1a');
    }
  }
  return out;
}

/** Draws the record with S-pixel squares. */
export function drawVinyl(ctx: CanvasRenderingContext2D, x0: number, y0: number, S: number, angle: number) {
  vinylPixels(VINYL, angle).forEach((colour, k) => {
    const y = Math.floor(k / VINYL);
    if (!colour) return;
    ctx.fillStyle = colour;
    ctx.fillRect(x0 + (k % VINYL) * S, y0 + y * S, S, S);
  });
}
