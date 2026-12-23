import { type AwardBook, type AwardGame, mergeBook, readBook, validDay } from "./awardStore";
import { CHAIN_ACHIEVEMENTS, chainGoals, checkChainAchievements, milestoneAwards, saveChainAchievements, wordTraits } from "./chainAchievements";
import { GRID_ACHIEVEMENTS, classicBadges, checkGridAchievements, saveGridAchievements } from "./gridAchievements";
import { loadGameState, loadStats, type GameStats, type GameState } from "./storage";
import { COLOR_MOVES, CLASSIC_MOVES } from "./grid/colors";
import { loadGridGameState, loadGridStats, type GridGameState, type GridResult } from "./gridStorage";

export const catalogs = { chain: CHAIN_ACHIEVEMENTS, grid: GRID_ACHIEVEMENTS };
const retired = new Set(["position_specialist", "triple_threat", ...classicBadges]);

export function collection(game: AwardGame) {
  return readBook(game, catalogs[game]);
}

export function counters(stats: GameStats, currentStreak: number) {
  const { extended, overall } = stats;
  return {
    currentStreak, totalWins: overall.won, totalSpeedSolves: extended.totalSpeedSolves,
    hardModeStreak: extended.hardModeStreak, clutchWins: extended.clutchWins,
    totalUnderPar: extended.totalUnderPar, uniqueWordsUsed: new Set(extended.uniqueWordsUsed).size,
  };
}

export function badgeList(game: AwardGame, book: AwardBook, stats: GameStats, streak: number) {
  const totals = counters(stats, streak);
  return Object.values(catalogs[game])
    .filter(b => !retired.has(b.id) || b.id in book)
    .map(b => {
      const earned = b.id in book;
      const goal = game === "chain" && !earned ? chainGoals[b.id] : undefined;
      const progress = goal && { value: Math.min(totals[goal[0]], goal[1]), target: goal[1], unit: goal[2] };
      return { ...b, earned, day: book[b.id], progress, fraction: progress ? progress.value / progress.target : 0 };
    })
    .sort((a, b) => Number(b.earned) - Number(a.earned) ||
      (b.day ?? "").localeCompare(a.day ?? "") || b.fraction - a.fraction);
}

function savedWin(state: GameState | null) {
  return state?.completed === true && state.won === true && validDay(state.date) && state.moves.length > 0 &&
    state.moves.every((m, i) => typeof m?.from === "string" && typeof m.to === "string" &&
      m.from.length === state.wordLength && m.to.length === state.wordLength && (!i || m.from === state.moves[i - 1].to)) &&
    (!state.goal || state.moves[state.moves.length - 1].to === state.goal);
}

// Repair only what previous daily results or lifetime counters prove. Practice
// and the current wall clock are never used to reconstruct an old achievement.
export function recoverAwards(day: string) {
  const stats = loadStats();
  const ext = stats.extended;
  const chain = milestoneAwards(counters(stats, Math.max(stats.overall.maxStreak, stats.overall.currentStreak)));
  if (stats.byLength[4].won) chain.push("first_win", "first_4l_win");
  if (stats.byLength[5].won) chain.push("first_win", "first_5l_win");
  if (ext.totalUnderPar > 0) chain.push("par_buster");
  if (ext.totalSpeedSolves > 0) chain.push("speed_solver");
  if (ext.clutchWins > 0) chain.push("close_call", "comeback_kid");
  if (ext.hardModeStreak > 0) chain.push("hard_mode_hero");
  if (ext.wonOnSaturday && ext.wonOnSunday) chain.push("weekend_warrior");
  if (stats.overall.distribution[6] > 0) chain.push("lucky_seven");
  const four = loadGameState(4), five = loadGameState(5);
  for (const state of [four, five]) {
    if (!savedWin(state)) continue;
    if (Array.isArray(state.awards)) saveChainAchievements(state.awards, state.date);
    // Older saves omit the move limit, route history and sometimes the timer.
    // Leave those criteria unearned unless an actual receipt confirms them.
    const end = Date.parse(state.moves[state.moves.length - 1].timestamp);
    const seconds = Number.isFinite(state.startTime) && end >= state.startTime ? (end - state.startTime) / 1000 : Infinity;
    chain.push(...checkChainAchievements({
      won: true, wordLength: state.wordLength === 4 ? 4 : 5, movesUsed: state.moves.length,
      hardMode: state.hard === true, unassisted: state.hintsUsed === 0 && !state.revealsUsed,
      totalWins: 1, currentStreak: 0, wonBothToday: false, timeElapsedSeconds: seconds,
      minDistance: state.baseline > 0 ? state.baseline : -Infinity, maxMoves: Infinity,
      ...wordTraits(state.moves),
    }));
  }
  if (savedWin(four) && savedWin(five) && four.date === five.date) {
    chain.push("both_lengths");
    if (four.hard && five.hard) chain.push("hard_mode_both");
    if (four.baseline && five.baseline) {
      const extra = Math.max(four.moves.length - four.baseline, five.moves.length - five.baseline);
      if (extra <= 1) chain.push("daily_sweep");
      if (extra <= 0) chain.push("double_perfect");
    }
  }
  saveChainAchievements(chain);

  const g = loadGridStats();
  const grid: string[] = [];
  function recoverGrid(info: Partial<GridResult & GridGameState>, won: boolean) {
    const { moves, timeToCompleteMs: timeMs } = info;
    const limit = info.rules === "colors" ? COLOR_MOVES : CLASSIC_MOVES;
    if (!Number.isInteger(moves) || moves < 1 || moves > limit) return;
    const words = Array.isArray(info.submittedWords) ? info.submittedWords : [];
    const topLevel = Array.isArray(info.grid)
      ? info.grid.flat().reduce((n, t) => Number.isInteger(t?.progress) ? Math.max(n, t.progress) : n, 0)
      : info.topLevel;
    grid.push(...checkGridAchievements({
      rules: info.rules, score: info.score, hintsUsed: info.hintsUsed, layers: info.layers, topLevel,
      won, moves, wordsSubmitted: moves, totalWins: Number(won), currentStreak: 0,
      timeMs: Number.isFinite(timeMs) && timeMs >= 0 ? timeMs : Infinity,
      longestWord: words.reduce((n, w) => typeof w?.word === "string" ? Math.max(n, w.word.length) : n, 0),
      usedCorner: !!info.usedCorner, usedDiagonal: !!info.usedDiagonal, usedPowerTile: !!info.usedPowerTile,
      reusedMaxTile: info.reusedMaxTile, purpleCount: info.purpleCount ?? 0, mutationCount: moves,
    }));
  }
  if (g.colorRounds > 0) {
    recoverGrid({
      rules: "colors", moves: COLOR_MOVES, score: g.bestColorScore, layers: g.bestColorLayers,
    }, true);
  }
  if (g.gamesCompleted > 0) grid.push("first_grid_win");
  recoverGrid({ moves: g.bestMoves }, true);
  if (g.longestWord?.length >= 7 || g.sevenPlusLetterWords) grid.push("long_word_finder");
  if (g.longestWord?.length >= 9) grid.push("monster_chain");
  if (g.totalPowerUses > 0) grid.push("power_player");
  if (Array.isArray(g.completedGames)) for (const win of g.completedGames) {
    if (win) recoverGrid(win, true);
  }
  for (const date of new Set([day, g.lastPlayedDate, g.lastWinDate])) {
    if (!validDay(date)) continue;
    const board = loadGridGameState(date);
    if (!board || board.dailySeed !== date) continue;
    if (Array.isArray(board.awards)) saveGridAchievements(board.awards, date);
    recoverGrid(board, board.isWin === true);
  }
  saveGridAchievements(grid);
}

// Portable badge-only backup. Deliberately exclude email addresses, settings,
// game answers and scores. A restore can never reset a daily or extend a streak.
export function badgeBackup() {
  return JSON.stringify({ format: "morph-badges", version: 1, chain: collection("chain"), grid: collection("grid") }, null, 2);
}

export const backupLimit = 65536;
export function importBadges(text: string) {
  if (text.length > backupLimit) throw new Error("Invalid backup");
  const input = JSON.parse(text);
  if (input?.format !== "morph-badges" || input.version !== 1) throw new Error("Invalid backup");
  const games = ["chain", "grid"] as const;
  for (const game of games) {
    const items = input[game];
    if (!items || typeof items !== "object" || Array.isArray(items)) throw new Error("Invalid collection");
    for (const [id, day] of Object.entries(items)) {
      if (!Object.prototype.hasOwnProperty.call(catalogs[game], id) || !(day === null || validDay(day))) {
        throw new Error("Unknown achievement or date");
      }
    }
  }
  return games.reduce((n, game) => n + mergeBook(game, catalogs[game], input[game]), 0);
}
