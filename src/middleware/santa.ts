import { randomInt } from "node:crypto";

/** One past match. `year` can be any number that grows with each draw. */
export type PastMatch = { giverId: string; receiverId: string; year: number };
export type Match = { giverId: string; receiverId: string };

const SELF = 1e12;       // never allowed
const PER_REPEAT = 1e6;  // each earlier time this pair happened
const LAST_DRAW = 1e4;   // same person as the previous draw

/** Hungarian algorithm: returns the cheapest column for each row. */
function assign(cost: number[][]): number[] {
  const n = cost.length;
  const u = Array(n + 1).fill(0), v = Array(n + 1).fill(0);
  const p = Array(n + 1).fill(0), way = Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const min = Array(n + 1).fill(Infinity), used = Array(n + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < min[j]) { min[j] = cur; way[j] = j0; }
        if (min[j] < delta) { delta = min[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; }
        else min[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const result: number[] = Array(n);
  for (let j = 1; j <= n; j++) result[p[j] - 1] = j - 1;
  return result;
}

export function drawSecretSanta(memberIds: string[], history: PastMatch[]): Match[] {
  const ids = [...new Set(memberIds)];
  if (ids.length < 3) throw new Error("Secret Santa needs at least 3 cousins");
  const lastYear = history.reduce((m, h) => Math.max(m, h.year), -Infinity);

  const cost = ids.map((giver) =>
    ids.map((receiver) => {
      if (giver === receiver) return SELF;
      const past = history.filter((h) => h.giverId === giver && h.receiverId === receiver);
      return past.length * PER_REPEAT
        + (past.some((h) => h.year === lastYear) ? LAST_DRAW : 0)
        + randomInt(1000); // makes each draw unpredictable
    })
  );

  return assign(cost).map((r, g) => ({ giverId: ids[g], receiverId: ids[r] }));
}