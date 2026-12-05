/** Bin grave positions into a cols x rows grid, normalised to 0..1 by the busiest cell. */
export const heatBins = (
  points: readonly (readonly [number, number])[],
  width: number,
  height: number,
  cols: number,
  rows: number,
): number[] => {
  const bins = new Array<number>(cols * rows).fill(0);
  for (const [x, y] of points) {
    const c = Math.min(cols - 1, Math.max(0, Math.floor((x / width) * cols)));
    const r = Math.min(rows - 1, Math.max(0, Math.floor((y / height) * rows)));
    bins[r * cols + c] = (bins[r * cols + c] ?? 0) + 1;
  }
  const max = Math.max(1, ...bins);
  return bins.map((b) => b / max);
};
