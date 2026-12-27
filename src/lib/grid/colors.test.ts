import { readFileSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { advanceGrid, gridError, openGrid, wordOn } from "./round";
import { installDictionary } from "./dictionary";
import { colorMedal, colorMove, COLOR_MOVES, colorProgress, LAYER_BONUS, shade } from "./colors";
import { getGridAchievements, classicBadges } from "../gridAchievements";
import { recordGrid } from "../records";
import { loadGridGameState, loadGridStats, saveGridStats } from "../gridStorage";
import { badgeBackup, recoverAwards } from "../collection";

const day = "2026-12-22";
beforeAll(() => installDictionary(readFileSync(new URL("../../../public/dict/twl06.txt", import.meta.url), "utf8")));
beforeEach(() => localStorage.clear());

describe("Grid color score", () => {
  it("matches each preview and preserves a playable move through 366 days", () => {
    for (let i = 0; i < 366; i++) {
      const seed = new Date(Date.UTC(2026, 11, 22 + i)).toISOString().slice(0, 10);
      let state = openGrid(seed, null, 1);
      const words = new Set<string>();
      for (let turn = 1; turn <= COLOR_MOVES; turn++) {
        expect(state.isEnded).toBe(false);
        const path = state.route;
        const tiles = state.grid.flat();
        const preview = colorMove(tiles, path);
        words.add(wordOn(state.grid, path));
        const step = advanceGrid(state, path, turn * 1000)!;
        expect(step.points.total).toBe(preview.total);
        expect(step.next.score - state.score).toBe(preview.total);
        expect(step.next.grid.flat().map(t => t.progress)).toEqual(preview.levels);
        expect(step.next.layers).toBe(preview.layers);
        expect(preview.total).toBeGreaterThanOrEqual(path.length);
        state = step.next;
        if (turn === 8) state = openGrid(seed, JSON.parse(JSON.stringify(state)));
      }
      expect(words.size).toBe(15);
      expect(state.isEnded && state.isWin).toBe(true);
      expect(state.score).toBe(state.submittedWords.reduce((sum, w) => sum + w.score, 0));
      expect(state.route).toEqual([]);
      expect(advanceGrid(state, [0, 1, 2, 3])).toBeNull();
    }
  }, 30000);

  it("awards layer points once and carries excess levels into the next color", () => {
    const tiles = openGrid(day).grid.flat();
    tiles.forEach((t, i) => { t.progress = i === 0 ? 0 : 1; t.isPower = false; });
    const step = colorMove(tiles, [0, 1, 2, 3]);
    expect(step).toMatchObject({ total: 14, filled: 3, layerPoints: 10, layers: 1 });
    expect(tiles[0].progress).toBe(0);
    tiles.forEach((t, i) => { t.progress = step.levels[i]; });
    expect(colorMove(tiles, [0, 1, 2, 3])).toMatchObject({ total: 4, layerPoints: 0, layers: 1 });
    tiles.forEach(t => { t.progress = 6; });
    expect(colorMove(tiles, [0, 1, 2, 3])).toMatchObject({ total: 4, filled: 4, layers: 6 });
    expect(shade(7)).toEqual(shade(1));
    expect(shade(0)).not.toEqual(shade(6));
  });

  it("prioritizes low tiles for cascades, counts each bolt and never double-counts a bonus", () => {
    const tiles = openGrid(day).grid.flat();
    tiles.forEach((t, i) => { t.progress = i >= 22 ? 0 : 1; t.isPower = i === 0 || i === 1; });
    const path = [0, 1, 2, 3, 4, 9, 8, 7];
    for (let size = 4; size <= 8; size++) {
      const move = colorMove(tiles, path.slice(0, size));
      const hits = Math.min(size - 4, 3);
      expect(move.bonus).toEqual([22, 23, 24].slice(0, hits));
      expect(move.total).toBe(size + 2 + hits + (hits === 3 ? LAYER_BONUS : 0));
      expect(move.levels[0]).toBe(3);
    }
    expect(colorProgress(tiles.map(t => t.progress)).layers).toBe(0);
  });

  it("resumes after a high scoring move and ignores invalid submissions", () => {
    const state = openGrid(day, null, 7);
    const path = [0, 1, 2, 3, 4, 9, 8];
    path.forEach((p, i) => { state.grid.flat()[p].char = "LETTERS"[i]; });
    state.grid[0][0].isPower = true;
    const next = advanceGrid(state, path, 9)!.next;
    const restored = openGrid(day, { ...JSON.parse(JSON.stringify(next)), score: 0, layers: 83 });
    expect(restored).toEqual(next);
    expect(advanceGrid(next, next.route, 11)).toEqual(advanceGrid(restored, restored.route, 11));
    expect(gridError(state, [0, 1, 2, 1])).toMatch(/once/);
    expect(advanceGrid(state, [0, 1, 2])).toBeNull();
    expect(state.score).toBe(0);
    expect(state.moves).toBe(0);
  });

  it("assigns score medals at the exact published boundaries", () => {
    expect([59, 60, 89, 90, 109, 110, 134, 135, 230].map(colorMedal)).toEqual([
      "none", "bronze", "bronze", "silver", "silver", "gold", "gold", "platinum", "platinum",
    ]);
  });
});

function play(date: string, hintsUsed = 0) {
  let round = { ...openGrid(date), hintsUsed };
  while (!round.isEnded) {
    const step = advanceGrid(round, round.route)!;
    round = recordGrid(step);
    recordGrid(step);
  }
  return round;
}

describe("Color daily progress", () => {
  it("credits both bolts on a two-lightning word just once, including after reload", () => {
    const board = openGrid(day);
    const path = board.route;
    board.grid.flat().forEach((tile, i) => { tile.isPower = path[0] === i || path[1] === i; });
    const step = advanceGrid(board, path)!;
    expect(step.color.power).toHaveLength(2);
    expect(step.next.submittedWords[0].power).toBe(2);
    expect(recordGrid(step).score).toBe(path.length + 1 + 2);
    expect(loadGridStats()).toMatchObject({ totalPowerUses: 2, totalWordsAllGames: 1 });
    const reopened = openGrid(day, loadGridGameState(day));
    expect(reopened.score).toBe(step.next.score);
    recordGrid(step);
    expect(loadGridStats()).toMatchObject({ totalPowerUses: 2, totalWordsAllGames: 1 });
  });

  it("ignores a broken legacy daily instead of locking the current board", () => {
    const key = "morphGrid_gameState_" + day;
    const damaged = { dailySeed: day, moves: 8, isEnded: true, submittedWords: [] };
    localStorage.setItem(key, JSON.stringify(damaged));
    expect(loadGridGameState(day)).toBeNull();
    const round = openGrid(day, loadGridGameState(day));
    const after = recordGrid(advanceGrid(round, round.route)!);
    expect(loadGridGameState(day)).toMatchObject({ moves: 1, score: after.score, rules: "colors" });
  });

  it("rechecks stale finish flags on an older board without losing its score", () => {
    const start = openGrid(day, null, 3, "classic");
    const first = advanceGrid(start, start.route)!.next;
    localStorage.setItem("morphGrid_gameState_" + day, JSON.stringify({
      ...first, rules: undefined, isEnded: true, isWin: true,
    }));
    expect(loadGridGameState(day)).toMatchObject({
      moves: 1, isEnded: false, isWin: false, rules: "classic", score: first.score,
    });
  });

  it("keeps old boards and their original finish condition, including on reload", () => {
    const classic = openGrid(day, null, 3, "classic");
    const first = advanceGrid(classic, classic.route)!.next;
    let resumed = openGrid(day, { ...first, rules: undefined });
    expect(resumed).toEqual(first);
    while (!resumed.isEnded) resumed = advanceGrid(resumed, resumed.route)!.next;
    const receipt = openGrid(day, { ...resumed, rules: undefined });
    expect(receipt.isWin && receipt.isEnded).toBe(true);
    expect(receipt.rules).toBe("classic");
    expect(receipt.score).toBe(resumed.score);
    expect(openGrid(day, { ...classic, rules: undefined, hintsUsed: 1 }).rules).toBe("classic");
  });

  it("keeps Classic records, credits one medal per daily and never infers Classic feats", () => {
    const past = loadGridStats();
    past.bestScore = 855;
    past.bestMoves = 12;
    saveGridStats(past);
    const result = play(day, 1);
    expect(result.newBest).toBe(true);
    expect(result.awards).not.toContain("grid_solo");
    expect(loadGridStats()).toMatchObject({
      gamesPlayed: 1, gamesCompleted: 1, colorRounds: 1, bestColorScore: result.score,
      bestScore: 855, bestMoves: 12, totalWordsAllGames: 15, streakDays: 1,
      medals: { [colorMedal(result.score)]: 1 },
    });
    expect(openGrid(day, loadGridGameState(day))).toEqual(result);
    const second = play("2026-12-23");
    expect(second.awards).toContain("grid_solo");
    expect(loadGridStats().streakDays).toBe(2);
    expect(loadGridStats().bestColorScore).toBe(Math.max(result.score, second.score));
    const file = badgeBackup();
    recoverAwards("2026-12-23");
    expect(badgeBackup()).toBe(file);
    expect(getGridAchievements().some(id => classicBadges.includes(id))).toBe(false);
    expect(getGridAchievements()).toEqual(expect.arrayContaining(["grid_century", "first_layer", "first_grid_win"]));
  });

  it("keeps a practice replay independent from the daily result, badges and stats", () => {
    const result = play(day);
    const file = badgeBackup();
    const stats = loadGridStats();
    let replay = openGrid(day);
    while (!replay.isEnded) replay = advanceGrid(replay, replay.route)!.next;
    expect(replay.score).toBe(result.score);
    expect(loadGridGameState(day)).toEqual(result);
    expect(loadGridStats()).toEqual(stats);
    expect(badgeBackup()).toBe(file);
  });
});
