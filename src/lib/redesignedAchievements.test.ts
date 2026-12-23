import { readFileSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fromZonedTime } from "date-fns-tz";
import { advanceChain, openChain } from "./chain/round";
import { chainRoute } from "./chain/route";
import { puzzleForDay } from "./gameLogic";
import { installDictionary } from "./grid/dictionary";
import { advanceGrid, openGrid } from "./grid/round";
import { gridSnapshot } from "./grid/snapshot";
import { badgeBackup, badgeList, collection, recoverAwards } from "./collection";
import { recordChain, recordGrid } from "./records";
import { loadGameState, loadStats, saveGameState } from "./storage";
import { loadGridGameState, loadGridStats, recordGridWin, saveGridGameState } from "./gridStorage";
import { checkGridAchievements } from "./gridAchievements";

const day = "2026-12-22";
beforeEach(() => localStorage.clear());
beforeAll(() => installDictionary(readFileSync(new URL("../../public/dict/twl06.txt", import.meta.url), "utf8")));

function shelf(game: "chain" | "grid", date = day) {
  return badgeList(game, collection(game), loadStats(), 0, date);
}

function solve(date: string, length: 4 | 5, time = "07:30:00", ms = 10000, words?: string[]) {
  const p = puzzleForDay(length, date);
  const end = fromZonedTime(date + "T" + time, "America/New_York");
  const hard = !words;
  const start = openChain(p, hard, null, end.getTime() - ms);
  const route = words ?? chainRoute(p, [p.startWord], hard)!;
  const win = route.reduce((s, word) => advanceChain(p, s, word, end.toISOString())!, start);
  const distances = words?.map((_, i) => chainRoute(p, [p.startWord, ...words.slice(0, i)], hard)!.length);
  return recordChain(p, win, distances?.some((d, i) => i > 0 && d > distances[i - 1]) ?? false);
}

describe("Daily achievement paths", () => {
  it("earns all 48 Chain badges with legal moves over 250 consecutive dates, without setting counters", () => {
    // The first three wins spend the full allowance. The fourth plays
    // a palindrome and finishes in seven. Use Hard mode for the remaining wins.
    const paths = [
      "BOLD BALD BALL BELL BELT BENT WENT WANT WART WARM",
      "DOSE DOME COME CAME CAFE CARE CORE CORK COOK COOL",
      "BEEN BEAN BEAD BEAK BEAM BEAT BENT BEND BIND BIRD",
      "PEEP PEEK PEAK PECK PICK LICK LINK",
    ];
    for (let n = 0; n < 250; n++) {
      const date = new Date(Date.UTC(2025, 9, 6 + n)).toISOString().slice(0, 10);
      expect(solve(date, 4, "07:15:00", 12000, paths[n]?.split(" ")).won).toBe(true);
      if (n === 249) expect(collection("chain")).not.toHaveProperty("five_hundred_club");
      expect(solve(date, 5, "23:20:00").won).toBe(true);
    }
    expect(loadStats().overall).toMatchObject({ won: 500, currentStreak: 250 });
    expect(shelf("chain")).toHaveLength(48);
    expect(shelf("chain").filter(b => !b.earned).map(b => b.id)).toEqual([]);
    expect(Object.keys(collection("chain"))).toHaveLength(48);
    const file = badgeBackup();
    recoverAwards(day);
    expect(badgeBackup()).toBe(file);
  }, 30000);

  it("uses Eastern time, strict time limits and the saved last move on reload", () => {
    for (const [date, time, ms, expected] of [
      [day, "07:59:59", 14999, ["morning_person", "speed_solver", "blitz_solver", "instant_win"]],
      [day, "08:00:00", 15000, ["speed_solver", "blitz_solver"]],
      ["2026-07-01", "22:59:59", 30000, ["speed_solver"]],
      ["2026-07-01", "23:00:00", 60000, ["night_owl"]],
      [day, "00:00:00", -1, []],
    ] as const) {
      localStorage.clear();
      const win = solve(date, 4, time, ms);
      const ids = ["morning_person", "night_owl", "speed_solver", "blitz_solver", "instant_win"];
      expect(ids.filter(id => win.awards.includes(id))).toEqual(expected);
      localStorage.clear();
      saveGameState({ ...win, awards: [] });
      recoverAwards(day);
      expect(ids.filter(id => id in collection("chain"))).toEqual(expected);
    }
  });

  it("keeps same-day goals separate from streaks and ignores partial wins", () => {
    const win = solve(day, 4);
    const goal = (date: string) => shelf("chain", date).find(b => b.id === "double_perfect");
    expect(goal(day).progress).toMatchObject({ value: 1, target: 2, today: true });
    expect(goal("2026-12-23").progress.value).toBe(0);
    saveGameState({ ...win, completed: false });
    solve(day, 5);
    recoverAwards(day);
    for (const id of ["both_lengths", "hard_mode_both", "double_perfect", "daily_sweep"]) {
      expect(collection("chain")).not.toHaveProperty(id);
    }
    saveGameState({ ...win, baseline: undefined });
    recoverAwards(day);
    expect(collection("chain").both_lengths).toBe(day);
    expect(collection("chain")).not.toHaveProperty("double_perfect");
    expect(collection("chain")).not.toHaveProperty("daily_sweep");
    expect(loadGameState(5)?.won).toBe(true);
  });
});

// Real traces on a generated board. The first word uses lightning, the
// second is entirely diagonal and the third starts from a corner.
const traces = [
  [19,13,8,7,6,10,16,15,21,17], [10,16,12,8,2], [0,5,11,6,12,8,9,14],
  [17,22,23,24,19,14,9,13], [17,11,5,6,10,15,16,22], [16,11,7,12,18,19,23,24],
  [22,23,24,18,14,13,19], [5,6,7,3,9,8,13,17], [4,8,12,7,2,1,0],
  [24,23,17,21,16,10], [14,13,17,22,23,19], [20,21,22,23,24,19,18],
  [18,13,9,14,8,12,11,6,10], [5,11,6,7,1,2,8], [7,3,8,4,9,13,14],
];

describe("Color Grid badges", () => {
  it("unlocks every active badge in a legal daily and credits exactly one medal on the last move", () => {
    let game = openGrid(day, null, 1000);
    for (const [i, path] of traces.entries()) {
      game = recordGrid(advanceGrid(game, path, 1000 + (i + 1) * 5000)!);
      if (i === 0) {
        expect(game.awards).toEqual(expect.arrayContaining(["monster_chain", "supercharged", "power_player"]));
        expect(game.awards).not.toContain("diagonal_master");
      }
      if (i === 1) expect(game.awards).toContain("diagonal_master");
      if (i === 2) expect(game.awards).toContain("corner_start");
      if (game.moves < 15) {
        for (const id of ["grid_platinum", "grid_solo", "first_grid_win", "speedster", "speed_demon"]) {
          expect(collection("grid")).not.toHaveProperty(id);
        }
        expect(loadGridStats().gamesCompleted).toBe(0);
        if (game.score >= 135) {
          expect(shelf("grid").find(b => b.id === "grid_platinum").progress)
            .toMatchObject({ value: game.moves, target: 15, unit: "moves" });
        }
      }
    }
    expect(game.score).toBe(204);
    expect(loadGridStats().medals).toEqual({ bronze: 0, silver: 0, gold: 0, platinum: 1 });
    expect(shelf("grid")).toHaveLength(15);
    expect(shelf("grid").filter(b => !b.earned).map(b => b.id)).toEqual([]);
    expect(new Set(game.awards)).toEqual(new Set(shelf("grid").map(b => b.id)));
    const file = badgeBackup();
    localStorage.clear();
    saveGridGameState({ ...game, awards: [], score: 0, layers: 0 });
    recoverAwards(day);
    expect(badgeBackup()).toBe(file);
  });

  it("tracks just this board, including hints, levels and the word length, across a reload", () => {
    const base = openGrid(day);
    const game = advanceGrid({ ...base, hintsUsed: 1 }, base.route)!.next;
    saveGridGameState({ ...game, score: 999, layers: 8, isWin: true, isEnded: true });
    recoverAwards(day);
    expect(loadGridGameState(day)).toMatchObject({ score: game.score, layers: 0, isWin: false, isEnded: false });
    const list = shelf("grid");
    const badge = (id: string) => list.find(b => b.id === id)!;
    expect(badge("grid_solo").note).toMatch(/Hint used/);
    expect(badge("first_grid_win").progress).toMatchObject({ value: 1, target: 15 });
    expect(badge("grid_century").progress.value).toBe(game.score);
    expect(badge("first_layer").progress).toMatchObject({ value: 6, target: 25 });
    expect(badge("full_spectrum").progress.value).toBe(Math.max(...game.grid.flat().map(t => t.progress)));
    expect(badge("monster_chain").progress.value).toBe(5);
    expect(shelf("grid", "2026-12-23").find(b => b.id === "first_grid_win").progress.value).toBe(0);
    for (const id of ["first_grid_win", "speedster", "grid_platinum", "first_layer", "grid_century"]) {
      expect(badge(id).earned).toBe(false);
    }
  });

  it("requires lightning and 5+ letters on the same word and rejects corrupt or premature finishes", () => {
    const initial = openGrid(day);
    const first = advanceGrid(initial, traces[0])!.next;
    const next = advanceGrid(first, traces[1])!.next;
    const separate = [{ word: "FAST", power: 1, timestamp: 1 }, { word: "LIGHT", power: 0, timestamp: 2 }];
    const facts = gridSnapshot({ ...next, submittedWords: separate }, day)!;
    expect(checkGridAchievements(facts)).not.toContain("supercharged");
    const awards = checkGridAchievements({ ...facts, won: true, score: 135, timeMs: 1000 });
    expect(awards).not.toContain("grid_platinum");
    expect(awards).not.toContain("speed_demon");
    expect(gridSnapshot({ ...next, submittedWords: [separate[0], separate[0]] }, day)).toBeNull();
    recordGridWin({ dateSeed: day, moves: 2, wordsUsed: 2, score: 135, rules: "colors" });
    expect(loadGridStats().gamesCompleted).toBe(0);
    expect(checkGridAchievements({ ...facts, wordsSubmitted: 1 })).toEqual([]);
    const finish = { ...facts, moves: 15, wordsSubmitted: 15, won: true };
    expect(checkGridAchievements({ ...finish, timeMs: -1 })).not.toContain("speedster");
    expect(checkGridAchievements({ ...finish, timeMs: 90000 })).not.toContain("speed_demon");
    expect(checkGridAchievements({ ...finish, timeMs: 180000 })).not.toContain("speedster");
    expect(checkGridAchievements({ ...finish, timeMs: 89999 })).toContain("speed_demon");
  });
});
