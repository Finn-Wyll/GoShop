/** The cheapest way to give every row a column of its own (Hungarian algorithm). Returns each row's column. */
function assign(cost: number[][]): number[] {
  const n = cost.length;
  const m = cost[0].length;
  const rowPrice = new Array<number>(n + 1).fill(0);
  const colPrice = new Array<number>(m + 1).fill(0);
  const rowOf = new Array<number>(m + 1).fill(0);
  const from = new Array<number>(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    rowOf[0] = i;
    let col = 0;
    const slack = new Array<number>(m + 1).fill(Infinity);
    const done = new Array<boolean>(m + 1).fill(false);
    do {
      done[col] = true;
      const row = rowOf[col];
      let step = Infinity;
      let next = 0;
      for (let j = 1; j <= m; j++) {
        if (done[j]) continue;
        const left = cost[row - 1][j - 1] - rowPrice[row] - colPrice[j];
        if (left < slack[j]) [slack[j], from[j]] = [left, col];
        if (slack[j] < step) [step, next] = [slack[j], j];
      }
      for (let j = 0; j <= m; j++) {
        if (done[j]) {
          rowPrice[rowOf[j]] += step;
          colPrice[j] -= step;
        } else slack[j] -= step;
      }
      col = next;
    } while (rowOf[col] !== 0);
    for (; col; col = from[col]) rowOf[col] = rowOf[from[col]];
  }
  const colOf = new Array<number>(n);
  for (let j = 1; j <= m; j++) if (rowOf[j]) colOf[rowOf[j] - 1] = j - 1;
  return colOf;
}

/**
 * Pairs rows with columns so the whole page fits best, and keeps only the pairs
 * that are certain: ones where every other arrangement is worse by `margin`.
 * A row may stay alone at a cost of `alone`. Infinity rules a pair out.
 */
export function surePairs(cost: number[][], alone: number, margin: number): [row: number, col: number][] {
  if (!cost.length) return [];
  const labels = cost[0].length;
  const never = 1e6;
  // One spare column per row, for staying alone.
  const full = cost.map((row) => [...row.map((c) => Math.min(c, never)), ...cost.map(() => alone)]);
  const total = (matrix: number[][], picks: number[]) => picks.reduce((sum, col, row) => sum + matrix[row][col], 0);
  const best = assign(full);
  const bestTotal = total(full, best);
  return best.flatMap((col, row): [number, number][] => {
    if (col >= labels || full[row][col] >= never) return [];
    const without = full.map((r, i) => (i === row ? r.with(col, never) : r));
    return total(without, assign(without)) - bestTotal >= margin ? [[row, col]] : [];
  });
}
