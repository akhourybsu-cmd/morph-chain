import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CURATED_4L_PUZZLES } from "./curatedPuzzles4L";
import { CURATED_5L_PUZZLES } from "./curatedPuzzles5L";
import { getCuratedDictionary } from "./curatedDictionary";
import {
  calculateDistance, distancesTo, getPracticePuzzle, isOneLetterDifferent,
  isValidWord, neighbors, puzzleForDay,
} from "./gameLogic";
import { advanceChain, chainError, nextHint, openChain, swapState, undoChain } from "./chain/round";
import { installDictionary, isValidWord as gridWord } from "./grid/dictionary";
import { advanceGrid, gridError, isPath, openGrid, ROUTE_WORDS, wordOn } from "./grid/round";
import { getYesterday } from "./dateUtils";
import { liveStreak, recordChain, recordGrid } from "./records";
import { loadStats } from "./storage";
import { loadGridStats } from "./gridStorage";
import { getChainAchievements } from "./chainAchievements";
import { getMedalForMoves } from "./gridAchievements";

const day = "2026-12-22";
const cold = puzzleForDay(4, day, 0);
beforeAll(() => installDictionary(readFileSync(new URL("../../public/dict/twl06.txt", import.meta.url), "utf8")));

describe("Chain rotation", () => {
  for (const length of [4, 5] as const) {
    it("replays a shortest, common-word, hard-mode solution for every " + length + "-letter pair", () => {
      const bank = length === 4 ? CURATED_4L_PUZZLES : CURATED_5L_PUZZLES;
      expect(new Set(bank.map(p => [p.start, p.goal].sort().join("-"))).size).toBe(400);
      for (const [i, pair] of bank.entries()) {
        const p = puzzleForDay(length, day, i);
        const common = getCuratedDictionary(length);
        const d = distancesTo(p.goalWord, new Set(), true);
        expect(common.has(p.startWord) && common.has(p.goalWord)).toBe(true);
        expect(calculateDistance(p.startWord, p.goalWord)).toBe(pair.minDist);
        expect(d.get(p.startWord)).toBe(pair.minDist);
        expect(p.minDistance).toBeLessThanOrEqual(p.maxMoves);
        let state = openChain(p, true);
        let word = p.startWord;
        while (word !== p.goalWord) {
          const next = neighbors(word).find(v => d.get(v) === d.get(word)! - 1)!;
          expect(isValidWord(next, length) && isOneLetterDifferent(word, next)).toBe(true);
          state = advanceChain(p, state, next)!;
          word = next;
        }
        expect(state.won && state.completed).toBe(true);
        expect(state.moves).toHaveLength(p.minDistance);
      }
    }, 30000);
  }

  it("does not accept duplicates, jumps, invalid words or postgame submissions", () => {
    const start = openChain(cold, false);
    const first = advanceChain(cold, start, "CORD")!;
    expect(first.moves.length).toBe(1);
    expect(chainError(cold, first, "COLD")).toMatch(/Already/);
    expect(advanceChain(cold, start, "CARD")).toBeNull();
    expect(advanceChain(cold, start, "CXLD")).toBeNull();
    const end = ["CARD", "WARD", "WARM"].reduce((s, w) => advanceChain(cold, s, w)!, first);
    expect(end.won).toBe(true);
    expect(undoChain(end)).toBe(end);
    expect(advanceChain(cold, end, "WORM")).toBeNull();
  });

  it("keeps a single earned double swap through reload and undo", () => {
    const p = { ...puzzleForDay(5, day), startWord: "PLANT", goalWord: "HEART" };
    let state = openChain(p, false);
    expect(advanceChain(p, state, "SLATE")).toBeNull();
    for (const word of ["PLANE", "PLATE", "SLATE"]) state = advanceChain(p, state, word)!;
    expect(swapState(openChain(p, true, state)).ready).toBe(true);
    const spent = advanceChain(p, state, "SHAKE")!;
    expect(swapState(openChain(p, true, spent)).spent).toBe(true);
    expect(advanceChain(p, spent, "SPARE")).toBeNull();
    expect(swapState(undoChain(spent)).ready).toBe(true);
  });

  it("hints only on unused, playable words and keeps practice separate after rotation", () => {
    for (const length of [4, 5] as const) {
      const p = puzzleForDay(length, day);
      let state = openChain(p, true);
      while (!state.completed) state = advanceChain(p, state, nextHint(p, state)!)!;
      expect(state.won).toBe(true);
      expect(nextHint(p, state)).toBeNull();
      const practice = getPracticePuzzle(length, 7, day);
      expect([p.puzzleIndex % 400, 7]).not.toContain(practice.puzzleIndex);
    }
    expect(getYesterday("2026-03-09")).toBe("2026-03-08");
    expect(puzzleForDay(4, "2025-10-06").puzzleIndex).toBe(0);
    expect(puzzleForDay(4, "2026-11-02").puzzleIndex - puzzleForDay(4, "2026-11-01").puzzleIndex).toBe(1);
  });
});

describe("Grid round", () => {
  it("loads long words and rejects short, repeated, skipped and out-of-bounds tiles", () => {
    expect(ROUTE_WORDS.every(gridWord)).toBe(true);
    expect(["PUZZLE", "LETTERS", "TREASURES"].every(gridWord)).toBe(true);
    expect(gridWord("CAT")).toBe(false);
    const s = openGrid(day);
    expect(isPath([0, 6, 7, 11])).toBe(true);
    for (const p of [[0, 1, 2], [0, 1, 2, 0], [0, 1, 2, 1], [0, 4, 5, 6], [25, 24, 23, 22]]) {
      expect(advanceGrid(s, p)).toBeNull();
    }
    const word = wordOn(s.grid, s.route);
    expect(gridError({ ...s, submittedWords: [{ word, timestamp: 1 }] }, s.route)).toMatch(/already/);
  });

  it("replays the complete evolving grid for 366 consecutive daily seeds", () => {
    for (let dayIndex = 0; dayIndex < 366; dayIndex++) {
      const seed = new Date(Date.UTC(2026, 11, 22 + dayIndex)).toISOString().slice(0, 10);
      let s = openGrid(seed, null, 1);
      while (!s.isEnded) {
        const before = s.grid.flat().map(t => t.progress);
        const result = advanceGrid(s, s.route, 2)!;
        expect(result.next.grid.flat().every((t, i) => t.progress >= before[i] && t.progress <= 2)).toBe(true);
        expect(result.next.score).toBe(s.score + result.points.total);
        s = result.next;
      }
      expect(s.isWin && s.purpleCount === 25).toBe(true);
      expect(s.moves).toBeLessThanOrEqual(15);
      expect(new Set(s.submittedWords.map(w => w.word)).size).toBe(s.moves);
      expect(advanceGrid(s, [1, 2, 3, 4])).toBeNull();
    }
  }, 30000);

  it("restores precisely the same next board, bonuses, score and power usage", () => {
    const s = openGrid(day);
    const path = [0, 1, 2, 3, 4, 9, 8];
    path.forEach((p, i) => { s.grid.flat()[p].char = "LETTERS"[i]; });
    s.grid[0][0].isPower = true;
    const step = advanceGrid(s, path, 10)!;
    expect(step.bonus.length).toBe(3);
    expect(step.points.power).toBe(20);
    expect(step.next.usedCorner && step.next.usedPowerTile).toBe(true);
    const restored = openGrid(day, JSON.parse(JSON.stringify(step.next)));
    expect(advanceGrid(restored, restored.route, 20)).toEqual(advanceGrid(step.next, step.next.route, 20));
    expect(advanceGrid({ ...s, moves: 19 }, path)!.next).toMatchObject({ isEnded: true, isWin: false });
    s.grid.flat().forEach(t => { t.progress = 1; });
    s.grid.flat().forEach((t, i) => { if (!path.includes(i)) t.progress = 2; });
    expect(advanceGrid({ ...s, moves: 19 }, path)!.next).toMatchObject({ isEnded: true, isWin: true });
  });
});

describe("Daily records", () => {
  beforeEach(() => localStorage.clear());

  function solve(length: 4 | 5, date: string) {
    const puzzle = puzzleForDay(length, date);
    let round = openChain(puzzle, true);
    while (!round.completed) round = advanceChain(puzzle, round, nextHint(puzzle, round)!)!;
    recordChain(puzzle, round, false);
    recordChain(puzzle, round, false);
  }

  it("counts both lengths once, extends the streak once a day and resets after a miss", () => {
    solve(4, day);
    solve(5, day);
    expect(loadStats().overall).toMatchObject({ played: 2, won: 2, currentStreak: 1 });
    expect(getChainAchievements()).toEqual(expect.arrayContaining(["both_lengths", "double_perfect", "hard_mode_both"]));
    solve(5, "2026-12-23");
    expect(loadStats().overall).toMatchObject({ played: 3, currentStreak: 2 });
    expect(liveStreak(loadStats().lastWinDate, 2, "2026-12-25")).toBe(0);
    solve(4, "2026-12-25");
    expect(loadStats().overall).toMatchObject({ played: 4, currentStreak: 1, maxStreak: 2 });
  });

  it("allows a win on the second length to rescue a streak after a loss", () => {
    solve(4, getYesterday(day));
    const p = { ...cold, maxMoves: 1 };
    const lost = advanceChain(p, openChain(p, false), "CORD")!;
    recordChain(p, lost, false);
    solve(5, day);
    expect(loadStats().overall).toMatchObject({ played: 3, won: 2, currentStreak: 2 });
  });

  it("credits each Grid word, win, high score and medal exactly once on repeated saves", () => {
    let s = openGrid(day);
    while (!s.isEnded) {
      const step = advanceGrid(s, s.route)!;
      s = recordGrid(step);
      recordGrid(step);
    }
    expect(loadGridStats()).toMatchObject({
      gamesPlayed: 1, gamesCompleted: 1, totalWordsAllGames: s.moves, bestMoves: s.moves,
      bestScore: s.score, streakDays: 1, medals: { [getMedalForMoves(s.moves, true)]: 1 },
    });
  });
});
