export type RGB = [number, number, number];
export type Look = { tint: RGB; layers: string[] };

// Layer order is body, torso, head.
export const YOU: Look = { tint: [190, 90, 255], layers: ['BODY_skeleton', 'TORSO_plate_armor_arms_shoulders', 'HEAD_plate_armor_helmet'] };
export const CREATURES = ['ghost', 'cat', 'frog', 'raptor'] as const;

export function composite(layers: ArrayLike<number>[], tint: RGB): Map<number, RGB> {
  const out = new Map<number, RGB>();
  layers.forEach((p, layer) => {
    for (let k = 0; k * 4 < p.length; k++) {
      if (p[k * 4 + 3] <= 110) continue;
      const l = (p[k * 4] * 0.3 + p[k * 4 + 1] * 0.59 + p[k * 4 + 2] * 0.11) / 255;
      const colour: RGB = layer ? [p[k * 4], p[k * 4 + 1], p[k * 4 + 2]] : (tint.map((v) => Math.round(Math.min(255, v * (0.35 + l * 0.85)))) as RGB);
      out.set(k, l < 0.2 ? [18, 0, 26] : colour);
    }
  });
  return out;
}

const urls = import.meta.glob(['../assets/lpc/*.png', '../assets/weirdos/{ghost,cat,frog,raptor}.png'], { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export async function loadSheets() {
  const sheets = new Map<string, HTMLImageElement>();
  await Promise.all(Object.entries(urls).map(async ([path, url]) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    sheets.set(path.split('/').pop()!.replace('.png', ''), img);
  }));
  return sheets;
}

const cache = new Map<string, Map<number, RGB>>();
const scratch = () => Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d', { willReadFrequently: true })!;

function pixels(sheets: Map<string, HTMLImageElement>, look: Look, frame: number) {
  const key = `${look.tint}|${look.layers}|${frame}`;
  let found = cache.get(key);
  if (!found) {
    const t = scratch();
    found = composite(look.layers.map((n) => {
      t.clearRect(0, 0, 64, 64);
      t.drawImage(sheets.get(n)!, frame * 64, 128, 64, 64, 0, 0, 64, 64); // row 2 faces the viewer
      return t.getImageData(0, 0, 64, 64).data;
    }), look.tint);
    cache.set(key, found);
  }
  return found;
}

// Thick white-then-black border, so the sprites stand out from the typed room.
function sticker(ctx: CanvasRenderingContext2D, px: Map<number, RGB>, width: number, S: number, x0: number, y0: number) {
  const at = (k: number) => [x0 + (k % width) * S, y0 + Math.floor(k / width) * S];
  for (const [r, border] of [[2, '#000'], [1, '#fff']] as const) {
    ctx.fillStyle = border;
    for (const k of px.keys()) { const [a, b] = at(k); ctx.fillRect(a - r * S, b - r * S, S * (2 * r + 1), S * (2 * r + 1)); }
  }
  for (const [k, colour] of px) { const [a, b] = at(k); ctx.fillStyle = `rgb(${colour})`; ctx.fillRect(a, b, S, S); }
}

export function drawSkeleton(ctx: CanvasRenderingContext2D, sheets: Map<string, HTMLImageElement>, look: Look, frame: number, x: number, y: number) {
  const S = 3, px = pixels(sheets, look, frame);
  const x0 = Math.round(x - 32 * S), y0 = Math.round(y - 62 * S);
  sticker(ctx, px, 64, S, x0, y0);
  ctx.font = 'bold 5px Consolas, "Cascadia Mono", monospace';
  for (const [k, colour] of px) { // texture glyphs on the skeleton only
    const l = (colour[0] * 0.3 + colour[1] * 0.59 + colour[2] * 0.11) / 255;
    if (l > 0.15) { ctx.fillStyle = l > 0.6 ? '#0006' : '#fff6'; ctx.fillText(l > 0.75 ? '@' : l > 0.45 ? '#' : '%', x0 + (k % 64) * S, y0 + (k >> 6) * S); }
  }
}

export function drawCreature(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number) {
  const t = scratch();
  t.drawImage(img, 0, 0);
  const data = t.getImageData(0, 0, 32, 32).data, px = new Map<number, RGB>();
  let low = 0;
  for (let k = 0; k < 1024; k++) {
    if (data[k * 4 + 3] <= 110) continue;
    px.set(k, [data[k * 4], data[k * 4 + 1], data[k * 4 + 2]]);
    low = Math.max(low, (k >> 5) + 1);
  }
  sticker(ctx, px, 32, 3, Math.round(x - 48), Math.round(y - low * 3));
}
