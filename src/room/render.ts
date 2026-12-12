// src/room/render.ts
import { CELL, project, type Grid } from './grid';
import { FAN_SPOTS } from './scene';
import { pose } from './tempo';
import { YOU, drawSkeleton, drawCreature } from './skeleton';
import { spriteOf, type CreatureId } from './creatures';

export type Pointer = { x: number; y: number } | null;
const SOFA: [number, number, number] = [3, 9, 3];

export function paint(ctx: CanvasRenderingContext2D, grid: Grid, sheets: Map<string, HTMLImageElement>, crew: CreatureId[], step: number | null, pointer: Pointer) {
  ctx.textBaseline = 'top';
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.fillStyle = '#000';
  grid.cells.forEach(({ ch }, n) => { if (ch) ctx.fillRect((n % grid.w) * CELL.w, Math.floor(n / grid.w) * CELL.h, CELL.w, CELL.h); });
  ctx.font = 'bold 14px Consolas, "Cascadia Mono", monospace';
  grid.cells.forEach(({ ch, color }, n) => {
    if (!ch || ch === ' ') return;
    let x = (n % grid.w) * CELL.w, y = Math.floor(n / grid.w) * CELL.h;
    if (pointer) {
      const dx = x - pointer.x, dy = y - pointer.y, d = Math.hypot(dx, dy);
      if (d && d < 60) { x += (dx / d) * ((60 - d) / 4); y += (dy / d) * ((60 - d) / 4); }
    }
    ctx.fillStyle = color;
    ctx.fillText(ch, x, y);
    if (color === '#fff') ctx.fillText(ch, x + 0.8, y);
  });
  const at = (x: number, y: number, z = 0) => { const [c, r] = project(x, y, z); return [c * CELL.w, r * CELL.h + 8] as const; };
  const you = pose(step, 0), [x, y] = at(...SOFA);
  drawSkeleton(ctx, sheets, YOU, you.frame, x, y - (you.hop ? 6 : 0));
  FAN_SPOTS.slice(0, crew.length).forEach((spot, n) => {
    const [fx, fy] = at(...spot);
    drawCreature(ctx, sheets.get(spriteOf(crew[n]))!, fx, fy - (pose(step, n + 1).hop ? 12 : 0));
  });
}
