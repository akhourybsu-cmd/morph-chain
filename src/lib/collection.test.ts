import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { badgeBackup, badgeList, catalogs, collection, importBadges, recoverAwards } from "./collection";
import { chainGoals, checkChainAchievements, getChainAchievements, milestoneAwards, saveChainAchievements, type ChainAchievementContext } from "./chainAchievements";
import { classicBadges, checkGridAchievements, saveGridAchievements, type GridAchievementContext } from "./gridAchievements";
import { loadStats, saveStats, saveGameState } from "./storage";
import { loadGridStats, saveGridStats } from "./gridStorage";
import { advanceGrid, openGrid } from "./grid/round";
import { installDictionary } from "./grid/dictionary";
import { recordChain, recordGrid } from "./records";
import { advanceChain, askForHelp, openChain } from "./chain/round";
import { compareReplay, replayGoal } from "./chain/replay";
import { chainRoute } from "./chain/route";
import { puzzleForDay } from "./gameLogic";
import { localData } from "./localData";

const day = "2026-12-22";
beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());
beforeAll(() => installDictionary(readFileSync(new URL("../../public/dict/twl06.txt", import.meta.url), "utf8")));

const base: ChainAchievementContext = {
  won: true, unassisted: false, hardMode: false, wordLength: 4, movesUsed: 6, maxMoves: 10,
  minDistance: 4, currentStreak: 1, totalWins: 1, wonBothToday: false, timeElapsedSeconds: 60, hadWorseMove: false,
};

describe("Achievement criteria", () => {
  it("uses the same exact threshold for every milestone and its displayed progress", () => {
    for (const [id, [key, target]] of Object.entries(chainGoals)) {
      const zero = { currentStreak: 0, totalWins: 0 };
      expect(milestoneAwards({ ...zero, [key]: target - 1 })).not.toContain(id);
      expect(milestoneAwards({ ...zero, [key]: target })).toContain(id);
      expect(milestoneAwards({ ...zero, [key]: target + 1 })).toContain(id);
    }
    const stats = loadStats();
    stats.overall.won = 9;
    const list = badgeList("chain", { first_win: day }, stats, 1);
    expect(list[1]).toMatchObject({ id: "ten_wins", progress: { value: 9, target: 10 } });
    expect(list).toHaveLength(48);
  });

  it("can earn every active Chain badge, with no retired or unknown IDs", () => {
    const skilled = { ...base, wordLength: 5 as const, movesUsed: 4, unassisted: true, hardMode: true, wonBothToday: true,
      bothHard: true, bothUnderPar: true, usedDoubleSwap: true, perfectSolves4L: 1, perfectSolves5L: 1, hourOfDay: 7, timeElapsedSeconds: 12,
      hardModeStreak: 7, totalUnderPar: 10, totalSpeedSolves: 5, clutchWins: 3, totalWins: 500,
      currentStreak: 100, uniqueWordsUsed: 100, wonOnSaturday: true, wonOnSunday: true };
    const clutch = { ...base, movesUsed: 10, hadWorseMove: true, usedPalindrome: true, hourOfDay: 23,
      vowelsAdded: 4, consonantsAdded: 6 };
    const possible = [skilled, clutch, { ...base, movesUsed: 7 }].flatMap(checkChainAchievements);
    const active = Object.keys(catalogs.chain).filter(id => !["position_specialist", "triple_threat"].includes(id));
    expect(new Set(possible)).toEqual(new Set(active));
    expect(checkChainAchievements({ ...skilled, won: false })).toEqual([]);
    expect(checkChainAchievements(clutch)).not.toContain("no_detours");
    expect(checkChainAchievements(base)).not.toContain("speed_solver");
    expect(checkChainAchievements({ ...base, timeElapsedSeconds: 30 })).not.toContain("blitz_solver");
    expect(checkChainAchievements({ ...base, timeElapsedSeconds: 15 })).not.toContain("instant_win");
  });

  it("surfaces every Grid badge and keeps word feats separate from wins", () => {
    const game: GridAchievementContext = { won: true, moves: 6, wordsSubmitted: 6, timeMs: 30000, longestWord: 9,
      usedPowerTile: true, purpleCount: 25, currentStreak: 1, totalWins: 1, mutationCount: 6,
      usedCorner: true, usedDiagonal: true, reusedMaxTile: false };
    const slow = { ...game, moves: 19, wordsSubmitted: 19, timeMs: 180000, reusedMaxTile: true };
    const colors = { ...game, rules: "colors" as const, moves: 15, wordsSubmitted: 15, layers: 4, score: 140, topLevel: 7, hintsUsed: 0, chargedWord: true };
    expect(new Set([game, slow, colors].flatMap(checkGridAchievements))).toEqual(new Set(Object.keys(catalogs.grid)));
    expect(checkGridAchievements(colors).some(id => classicBadges.includes(id))).toBe(false);
    expect(checkGridAchievements({ ...slow, won: false })).toContain("word_hunter");
    expect(checkGridAchievements({ ...slow, won: false })).not.toContain("clutch_victory");
    expect(checkGridAchievements(slow)).not.toContain("no_reuse_win");
  });

  it("saves Grid word feats on the actual turn and keeps them in the final receipt", () => {
    let game = openGrid(day);
    game.grid.flat()[game.route[0]].isPower = true;
    const first = advanceGrid(game, game.route)!;
    game = recordGrid(first);
    expect(collection("grid").power_player).toBe(day);
    expect(game.awards).toContain("power_player");
    expect(collection("grid").first_grid_win).toBeUndefined();
    recordGrid(first);
    while (!game.isEnded) game = recordGrid(advanceGrid(game, game.route)!);
    expect(game.awards).toContain("first_grid_win");
    expect(game.awards.filter(id => id === "power_player")).toHaveLength(1);
    expect(loadGridStats().totalWordsAllGames).toBe(game.moves);
  });
});

describe("Saving and recovering collections", () => {
  it("uses a saved word path and legacy counters without guessing the clock or detours", () => {
    const p = puzzleForDay(4, day, 0);
    const win = ["CORD", "CARD", "CARE", "CORE", "BORE", "BARE", "BARD", "WARD", "WARM"]
      .reduce((s, word) => advanceChain(p, s, word)!, openChain(p, false));
    saveGameState({ ...win, startTime: undefined, awards: [] });
    localStorage.setItem("morphchain_stats", JSON.stringify({ won: 25, hardModeStreak: 3, distribution: [0, 0] }));
    recoverAwards(day);
    const ids = getChainAchievements();
    expect(ids).toEqual(expect.arrayContaining(["vowel_master", "consonant_king", "twenty_five_wins", "hard_mode_streak_3"]));
    for (const id of ["instant_win", "no_detours", "recovery_expert"]) expect(ids).not.toContain(id);
    expect(loadStats().overall.distribution).toHaveLength(14);
  });

  it("does not invent dates, discard retired awards or treat older wins as new", () => {
    localStorage.setItem("chain_achievements", JSON.stringify(["triple_threat", "triple_threat", "unknown", null]));
    const s = loadStats();
    s.overall.won = s.byLength[4].won = 26;
    s.overall.maxStreak = 7;
    s.extended.totalUnderPar = 4;
    saveStats(s);
    const grid = loadGridStats();
    grid.gamesCompleted = 5;
    grid.bestMoves = 8;
    saveGridStats(grid);
    recoverAwards(day);
    const before = badgeBackup();
    recoverAwards(day);
    expect(badgeBackup()).toBe(before);
    expect(getChainAchievements()).toEqual(expect.arrayContaining([
      "triple_threat", "first_win", "first_4l_win", "week_warrior", "twenty_five_wins", "three_under_par",
    ]));
    expect(collection("chain").week_warrior).toBeNull();
    expect(collection("chain").first_5l_win).toBeUndefined();
    expect(collection("chain").unassisted).toBeUndefined();
    expect(collection("grid").perfect_grid).toBeNull();
    expect(collection("grid").speedster).toBeUndefined();
    expect(getChainAchievements()).not.toContain("unknown");
  });

  it("repairs receipts on reload while never re-awarding the same completion", () => {
    const p = puzzleForDay(4, day, 0);
    const win = ["CORD", "CARD", "WARD", "WARM"].reduce((s, to) => advanceChain(p, s, to)!, openChain(p, false));
    const result = recordChain(p, win, false);
    expect(result.awards).toContain("perfect_solve");
    expect(recordChain(p, result, false).awards).toEqual([]);
    localStorage.removeItem("chain_achievements_dates");
    localStorage.setItem("chain_achievements","broken");
    recoverAwards(day);
    expect(collection("chain").perfect_solve).toBe(day);
    expect(loadStats().overall.won).toBe(1);
    saveGameState({ ...win, awards: [], hintsUsed: undefined });
    localStorage.removeItem("chain_achievements_dates");
    localStorage.removeItem("chain_achievements");
    recoverAwards(day);
    expect(getChainAchievements()).not.toContain("unassisted");
  });

  it("merges badges across devices without exposing or changing scores or puzzle words", () => {
    saveChainAchievements(["first_win", "first_win", "unassisted"], day);
    saveGridAchievements(["corner_start"], day);
    const backup = badgeBackup();
    expect(Object.keys(JSON.parse(backup))).toEqual(["format", "version", "chain", "grid"]);
    localStorage.clear();
    saveChainAchievements(["first_win", "perfect_solve"], "2026-12-23");
    const before = loadStats();
    expect(importBadges(backup)).toBe(2);
    expect(importBadges(backup)).toBe(0);
    expect(loadStats()).toEqual(before);
    expect(collection("chain")).toEqual({ first_win: day, unassisted: day, perfect_solve: "2026-12-23" });
    expect(collection("grid")).toEqual({ corner_start: day });
  });

  it("rejects malformed imports before changing either collection", () => {
    const base = { format: "morph-badges", version: 1, chain: { first_win: day } };
    for (const grid of [[], null, { unknown: day }, { corner_start: "2026-02-30" }, { constructor: null }]) {
      expect(() => importBadges(JSON.stringify({ ...base, grid }))).toThrow();
    }
    expect(() => importBadges(" ".repeat(65537))).toThrow();
    expect(() => importBadges("bogus")).toThrow();
    expect(collection("chain")).toEqual({});
  });

  it("allows a file backup even when persistent storage is blocked", () => {
    const spy = vi.spyOn(localStorage, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    saveChainAchievements(["first_win"], day);
    expect(localData.isTemporary()).toBe(true);
    expect(JSON.parse(badgeBackup()).chain.first_win).toBe(day);
    spy.mockRestore();
    localData.removeItem("chain_achievements");
    localData.removeItem("chain_achievements_dates");
  });
});

describe("Personal replay goals", () => {
  it("offers another Diamond only where a distinct shortest route exists", () => {
    let alternatives = 0;
    for (let i = 0; i < 400; i++) {
      const p = puzzleForDay(4, day, i);
      const path = chainRoute(p, [p.startWord], false)!;
      const result = path.reduce((s, word) => advanceChain(p, s, word)!, openChain(p, false));
      if (replayGoal(p, result, path.length) === "alternate") alternatives++;
    }
    expect(alternatives).toBe(132);
  }, 30000);

  it("checks new routes, shortcuts and independent solves against the daily", () => {
    const p = puzzleForDay(4, day, 0);
    const initial = openChain(p, false);
    const win = ["CORD", "CARD", "WARD", "WARM"].reduce((s, word) => advanceChain(p, s, word)!, initial);
    const second = ["CORD", "WORD", "WORM", "WARM"].reduce((s, word) => advanceChain(p, s, word)!, initial);
    expect(replayGoal(p, initial, 4)).toBeNull();
    expect(compareReplay("alternate", win, win)).toMatch(/Same route/);
    expect(compareReplay("alternate", win, second)).toMatch(/second Diamond/);
    const helped = { ...win, hintsUsed: askForHelp(p, initial, false).hintsUsed };
    expect(replayGoal(p, helped, 4)).toBe("unassisted");
    expect(compareReplay("unassisted", helped, win)).toMatch(/without help/);
    expect(replayGoal(p, win, 4)).toBe("alternate");
    const longer = { ...win, moves: [...win.moves, win.moves[0]] };
    expect(replayGoal(p, longer, 4)).toBe("shorten");
    expect(compareReplay("shorten", longer, win)).toBe("1 move saved!");
  });
});
