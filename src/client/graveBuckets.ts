import type { Grave } from '../shared/types.ts';

export const CELL = 16;
export const MAX_PER_CELL = 3;

export type Cell = {
  key: string;
  /** Snapped centre x of the cell and the floor y of its best grave. */
  x: number;
  y: number;
  /** Sorted by score, best first. */
  graves: Grave[];
};

const keyOf = (cx: number, cy: number): string => `${cx},${cy}`;

/** Snap graves to a 16x16 grid, best score first within each cell. */
export const bucketGraves = (graves: Iterable<Grave>): Map<string, Cell> => {
  const cells = new Map<string, Cell>();
  for (const g of graves) {
    const cx = Math.floor(g.x / CELL);
    const cy = Math.floor(g.y / CELL);
    const k = keyOf(cx, cy);
    const cell = cells.get(k) ?? { key: k, x: cx * CELL + CELL / 2, y: g.y, graves: [] };
    cell.graves.push(g);
    cells.set(k, cell);
  }
  for (const c of cells.values()) {
    c.graves.sort((a, b) => b.score - a.score || b.createdAt - a.createdAt);
    c.y = c.graves[0]?.y ?? c.y;
  }
  return cells;
};

/** Nearest cell within `radius` of a point, or undefined. Only scans nearby grid cells. */
export const nearestCell = (
  cells: ReadonlyMap<string, Cell>,
  px: number,
  py: number,
  radius: number,
): Cell | undefined => {
  const span = Math.ceil(radius / CELL) + 1;
  const cx = Math.floor(px / CELL);
  const cy = Math.floor(py / CELL);
  let best: Cell | undefined;
  let bestD = radius * radius;
  for (let dx = -span; dx <= span; dx++) {
    for (let dy = -span; dy <= span; dy++) {
      const c = cells.get(keyOf(cx + dx, cy + dy));
      if (!c) continue;
      // Measure to the middle of the stone, not its feet.
      const d = (c.x - px) ** 2 + (c.y - 10 - py) ** 2;
      if (d <= bestD) {
        best = c;
        bestD = d;
      }
    }
  }
  return best;
};
