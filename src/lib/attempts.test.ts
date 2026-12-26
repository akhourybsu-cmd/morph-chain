import { describe, expect, it } from "vitest";
import { continues, notePlay, seedBook, type PlayBook } from "./attempts";
import { chainOutcomes, change, gridOutcomes, type Report } from "./admin";
import type { Board } from "./links";

// The report counts a player once per window: the play whose previous date is empty or before it.
function playersSince(plays: { day: string; prev: string | null }[], from: string) {
  return plays.filter(p => p.day >= from && (p.prev === null || p.prev < from)).length;
}

describe("Counting players without identifying them", () => {
  function plays(list: [string, Board][], book: PlayBook = {}) {
    return list.map(([day, board]) => {
      const step = notePlay(book, day, board);
      book = step.book;
      return { day, prev: step.dates.prevAny, game: step.dates.prevGame, first: step.dates.firstDay };
    });
  }
  it("counts a browser once however many boards or days it plays", () => {
    const log = plays([["2026-12-26", "4"], ["2026-12-26", "5"], ["2026-12-26", "grid"], ["2026-12-27", "4"], ["2026-12-30", "4"]]);
    expect(playersSince(log, "2026-12-26")).toBe(1);
    expect(playersSince(log, "2026-12-27")).toBe(1);
    expect(playersSince(log, "2026-12-30")).toBe(1);
    expect(playersSince(log, "2026-12-31")).toBe(0);
    expect(log.every(p => p.first === "2026-12-26")).toBe(true);
  });
  it("treats a Chain player's first Grid as new to Grid only", () => {
    const [, grid] = plays([["2026-12-26", "4"], ["2026-12-27", "grid"]]);
    expect(grid.prev).toBe("2026-12-26");
    expect(grid.game).toBeNull();
  });
  it("doesn't call someone who played before tracking a new player", () => {
    const [play] = plays([["2026-12-26", "4"]], seedBook(null, null, null, "2026-12-20"));
    expect(play.prev).toBe("2026-12-20");
    expect(play.first).toBeNull();
    expect(seedBook()).toEqual({});
  });
});

describe("Counting attempts", () => {
  const slot = (facts: object, started = 5) => ({ puzzle: "p", started, facts: { undos: 0, rejected: 0, unknown: 0, moves: 0, ...facts } });
  it("keeps one attempt over a reload and starts another for a replay", () => {
    expect(continues(slot({ moves: 2 }), { mode: "practice", puzzle: "p", started: 5 })).toBe(true);
    expect(continues(slot({ moves: 2 }), { mode: "practice", puzzle: "p", started: 9 })).toBe(false);
    expect(continues(slot({ moves: 2 }), { mode: "daily", puzzle: "p", started: 9 })).toBe(true);
    expect(continues(slot({ moves: 2 }), { mode: "daily", puzzle: "tomorrow", started: 5 })).toBe(false);
    expect(continues(slot({ moves: 4, finished: true }), { mode: "daily", puzzle: "p", started: 5 })).toBe(false);
    expect(continues(null, { mode: "daily", puzzle: "p", started: 5 })).toBe(false);
  });
});

describe("Results in the console", () => {
  const report = {
    boards: { "4": { attempts: 10, finished: 8, won: 7 }, grid: { attempts: 5, finished: 4, won: 4 } },
    chainResults: [{ board: "4", over: 0, n: 3 }, { board: "4", over: 1, n: 2 }, { board: "4", over: 5, n: 2 }, { board: "5", over: 0, n: 9 }],
    gridScores: [{ score: 60, n: 1 }, { score: 89, n: 1 }, { score: 110, n: 1 }, { score: 135, n: 1 }],
  } as unknown as Report;
  it("accounts for every play exactly once", () => {
    expect(chainOutcomes(report, "4").map(b => b.n)).toEqual([3, 2, 0, 2, 1, 2]);
    expect(gridOutcomes(report).map(b => b.n)).toEqual([1, 1, 0, 2, 1]);
  });
  it("shows no trend without an earlier period", () => {
    expect(change(5, 0)).toBeNull();
    expect(change(5, undefined)).toBeNull();
    expect(change(15, 10)?.text).toBe("+50%");
  });
});
