// Run with vite-node. Never regenerate a live edition in place: indices are
// saved by players. New editions must start at a future Eastern midnight.
import { writeFileSync } from "node:fs";
import { getCuratedDictionary } from "../src/lib/curatedDictionary";
import { distancesTo, neighbors } from "../src/lib/gameLogic";
import { CURATED_4L_PUZZLES } from "../src/lib/curatedPuzzles4L";
import { CURATED_5L_PUZZLES } from "../src/lib/curatedPuzzles5L";

for (const n of [4, 5] as const) {
  const original = n === 4 ? CURATED_4L_PUZZLES : CURATED_5L_PUZZLES;
  const used = new Set(original.map(p => [p.start, p.goal].sort().join("")));
  const bank = getCuratedDictionary(n);
  const pools: [string,string][][] = Array.from({length: 8}, () => []);
  let seed = 2501 + n;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const degree = new Map([...bank].map(w => [w, neighbors(w).filter(v => bank.has(v)).length]));
  for (const a of bank) {
    const common = distancesTo(a, new Set(), true);
    const full = distancesTo(a);
    for (const [b, d] of common) {
      if (a >= b || d < n - 1 || d > n + 2 || full.get(b) !== d || used.has(a+b)) continue;
      if ([...a].filter((c, i) => c !== b[i]).length < 3) continue;
      if (Math.max(degree.get(a)!,degree.get(b)!) < 2) continue;
      const swap = degree.get(a)! < 2 || (degree.get(b)! >= 2 && random() < .5);
      pools[d].push(swap ? [b,a] : [a,b]);
    }
  }
  const last = new Map<string,number>();
  const count = new Map<string,number>();
  for (let i = -35; i < 0; i++) {
    const p = original[(444+i)%original.length];
    last.set(p.start,i);
    last.set(p.goal,i);
  }
  // Vary the number of steps without long runs of the hardest puzzles.
  const targets = [0,1,0,-1,1,0,2,0,-1,1,0,1,0,-1,2,0,1,-1,0,1,0,1,-1,0,1,0,2,-1,0,1,-1];
  const records: string[] = [];
  for (let i=0; i<10000; i++) {
    const d = n+targets[(i+(n===4?0:9)) % targets.length];
    const pool = pools[d];
    let slot = -1, best = Infinity;
    for (let trial=0; trial<120; trial++) {
      const k = Math.floor(random()*pool.length);
      const pair = pool[k];
      if (!pair || pair.some(w => i-(last.get(w) ?? -1000)<28)) continue;
      const value = pair.reduce((v,w) => v+(count.get(w) ?? 0),random()*5);
      if (value < best) { best=value; slot=k; }
    }
    if (slot < 0) throw Error("Too few fresh pairs for day " + i);
    const pair = pool[slot];
    pool[slot] = pool[pool.length-1];
    pool.pop();
    records.push(pair.join("")+d);
    for (const w of pair) { last.set(w,i); count.set(w,(count.get(w) ?? 0)+1); }
  }
  console.log(n, records.length, "puzzles with", count.size, "distinct endpoints");
  writeFileSync("src/lib/chain/calendar"+n+".txt", records.join("\n")+"\n");
}
