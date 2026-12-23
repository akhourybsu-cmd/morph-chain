import { describe, expect, it } from "vitest";
import { getPracticePuzzle, NEXT_EDITION, puzzleForDay } from "./gameLogic";
import { SeededRandom } from "./grid/seededRNG";

describe("Daily calendar",()=>{
  it("preserves existing IDs and supplies another 10,000 distinct pairs of each length",()=>{
    for (const n of [4,5] as const) {
      const seen = new Set<string>();
      const last = new Map<string,number>();
      for (let i=0;i<NEXT_EDITION+10000;i++) {
        const date=new Date(Date.UTC(2025,9,6+i)).toISOString().slice(0,10);
        const puzzle=puzzleForDay(n,date);
        const pair=[puzzle.startWord,puzzle.goalWord].sort().join("-");
        if (i>=NEXT_EDITION && (seen.has(pair) || [puzzle.startWord,puzzle.goalWord].some(w=>i-last.get(w)<28))) {
          throw Error("Repeated pair or endpoint on "+date);
        }
        last.set(puzzle.startWord,i); last.set(puzzle.goalWord,i);
        seen.add(pair);
      }
      expect(seen.size).toBe(10400);
      expect(puzzleForDay(n,"2026-12-23").puzzleIndex).toBe(443);
      expect(puzzleForDay(n,"2054-05-10").puzzleIndex).toBe(10443);
      expect(puzzleForDay(n,"2054-05-11").startWord).toEqual(puzzleForDay(n,"2025-10-06").startWord);
      for (const day of ["2026-12-23","2026-12-24","2054-05-10","2054-05-11"]) {
        const daily=puzzleForDay(n,day);
        const free=getPracticePuzzle(n,42,day);
        expect([daily.startWord+daily.goalWord,puzzleForDay(n,day,42).startWord+puzzleForDay(n,day,42).goalWord]).not.toContain(free.startWord+free.goalWord);
      }
    }
  });
  it("restores deterministic Grid streams and separates the old collision dates",()=>{
    const a=new SeededRandom("2043-04-13-gen-0");
    const b=new SeededRandom("2032-03-15-gen-0");
    expect(a.next()).not.toBe(b.next());
    for (const key of ["2026-12-23-gen-0","2026-12-24-gen-0","2054-05-10-morph"]) {
      const rng=new SeededRandom(key);
      rng.next();
      const state=rng.getState();
      const next=rng.next();
      rng.restoreState(state);
      expect(rng.next()).toBe(next);
    }
  });
});
