import { W, H } from './map';
import { TILE } from './config';

export interface Pt {
  x: number;
  y: number;
}

/** Binary min-heap keyed by f-score. */
class Heap {
  private items: number[] = [];
  constructor(private score: Float32Array) {}
  get size() {
    return this.items.length;
  }
  push(i: number) {
    const a = this.items;
    a.push(i);
    let n = a.length - 1;
    while (n > 0) {
      const p = (n - 1) >> 1;
      if (this.score[a[p]] <= this.score[a[n]]) break;
      [a[p], a[n]] = [a[n], a[p]];
      n = p;
    }
  }
  pop(): number {
    const a = this.items;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let n = 0;
      for (;;) {
        const l = n * 2 + 1;
        const r = l + 1;
        let m = n;
        if (l < a.length && this.score[a[l]] < this.score[a[m]]) m = l;
        if (r < a.length && this.score[a[r]] < this.score[a[m]]) m = r;
        if (m === n) break;
        [a[m], a[n]] = [a[n], a[m]];
        n = m;
      }
    }
    return top;
  }
}

const g = new Float32Array(W * H);
const f = new Float32Array(W * H);
const from = new Int32Array(W * H);
const stamp = new Uint32Array(W * H);
const closed = new Uint32Array(W * H);
let gen = 0;

const DIRS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
] as const;

/** A* over tiles with 8-way movement (no cutting corners). Returns tile path excluding the start. */
export function findPath(blocked: Uint8Array, sx: number, sy: number, tx: number, ty: number, maxNodes = 4000): Pt[] | null {
  if (blocked[ty * W + tx]) return null;
  gen++;
  const start = sy * W + sx;
  const goal = ty * W + tx;
  const h = (i: number) => {
    const dx = Math.abs((i % W) - tx);
    const dy = Math.abs(Math.floor(i / W) - ty);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  const heap = new Heap(f);
  g[start] = 0;
  f[start] = h(start);
  stamp[start] = gen;
  from[start] = -1;
  heap.push(start);
  let expanded = 0;
  while (heap.size) {
    const cur = heap.pop();
    if (closed[cur] === gen) continue;
    closed[cur] = gen;
    if (cur === goal) {
      const out: Pt[] = [];
      for (let n = goal; n !== start; n = from[n]) out.push({ x: n % W, y: Math.floor(n / W) });
      return out.reverse();
    }
    if (++expanded > maxNodes) return null;
    const cx = cur % W;
    const cy = Math.floor(cur / W);
    for (const [dx, dy, cost] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = ny * W + nx;
      if (blocked[n] || closed[n] === gen) continue;
      if (dx && dy && (blocked[cy * W + nx] || blocked[ny * W + cx])) continue;
      const ng = g[cur] + cost;
      if (stamp[n] === gen && ng >= g[n]) continue;
      stamp[n] = gen;
      g[n] = ng;
      f[n] = ng + h(n);
      from[n] = cur;
      heap.push(n);
    }
  }
  return null;
}

/** True if a disc of the given radius can slide in a straight line from a to b (world px). */
export function clearLine(blocked: Uint8Array, a: Pt, b: Pt, radius: number): boolean {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.ceil(dist / 6);
  for (let i = 0; i <= steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps;
    const y = a.y + ((b.y - a.y) * i) / steps;
    for (const [ox, oy] of [
      [-radius, -radius],
      [radius, -radius],
      [-radius, radius],
      [radius, radius],
    ]) {
      const tx = Math.floor((x + ox) / TILE);
      const ty = Math.floor((y + oy) / TILE);
      if (tx < 0 || ty < 0 || tx >= W || ty >= H || blocked[ty * W + tx]) return false;
    }
  }
  return true;
}

/** Turn a tile path into world waypoints and drop the ones we can skip by walking straight. */
export function smoothPath(blocked: Uint8Array, start: Pt, tiles: Pt[], radius: number, end?: Pt): Pt[] {
  const pts = tiles.map((t) => ({ x: t.x * TILE + TILE / 2, y: t.y * TILE + TILE / 2 }));
  if (end && pts.length) pts[pts.length - 1] = end;
  const out: Pt[] = [];
  let anchor = start;
  let i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !clearLine(blocked, anchor, pts[j], radius)) j--;
    out.push(pts[j]);
    anchor = pts[j];
    i = j + 1;
  }
  return out;
}

/** Tile-based line of sight (Bresenham). */
export function lineOfSight(sightBlocked: Uint8Array, x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    if (sightBlocked[y0 * W + x0]) return false;
    if (x0 === x1 && y0 === y1) return true;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

/** Nearest walkable tile to (tx, ty), searching outward in rings. */
export function nearestWalkable(blocked: Uint8Array, tx: number, ty: number, maxR = 4): Pt | null {
  for (let r = 0; r <= maxR; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = tx + dx;
        const y = ty + dy;
        if (x >= 0 && y >= 0 && x < W && y < H && !blocked[y * W + x]) return { x, y };
      }
  return null;
}
