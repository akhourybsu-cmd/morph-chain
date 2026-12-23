import { type AwardBook, type AwardGame, mergeBook, readBook, validDay } from "./awardStore";
import { CHAIN_ACHIEVEMENTS, chainGoals, checkChainAchievements, milestoneAwards, saveChainAchievements, chainFinish, savedWin } from "./chainAchievements";
import { GRID_ACHIEVEMENTS, classicBadges, gridTargets, checkGridAchievements, saveGridAchievements } from "./gridAchievements";
import { loadGameState, loadStats, type GameStats } from "./storage";
import { gridSnapshot } from "./grid/snapshot";
import { COLOR_MOVES } from "./grid/colors";
import { loadGridGameState, loadGridStats, type GridResult } from "./gridStorage";

export const catalogs = { chain: CHAIN_ACHIEVEMENTS, grid: GRID_ACHIEVEMENTS };
const retired = new Set(["position_specialist", "triple_threat", ...classicBadges]);

// Keep retired badges in backups and in the historical shelf only.
export function activeAwards(game: AwardGame, awards?: string[]) {
  const ids = new Set<string>(Array.isArray(awards) ? awards : []);
  return [...ids].filter(id => typeof id === "string" && !retired.has(id) &&
    Object.prototype.hasOwnProperty.call(catalogs[game], id));
}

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

export function earlierBadges(game: AwardGame, book: AwardBook) {
  return Object.values(catalogs[game])
    .filter(b => retired.has(b.id) && b.id in book)
    .map(b => ({ ...b, day: book[b.id] }));
}

function meter(value: number, target: number, unit: string, today = false) {
  return { value: Math.min(value, target), target, unit, today };
}

type Goals = Record<string, ReturnType<typeof meter> | string>;

function gridProgress(day?: string): Goals {
  const board = day ? gridSnapshot(loadGridGameState(day), day) : null;
  const word = board?.longestWord ?? 0;
  const goals: Goals = {
    long_word_finder: meter(word, gridTargets.longWord, "letters", true),
    monster_chain: meter(word, gridTargets.monster, "letters", true),
  };
  if (board?.rules === "classic") {
    return { ...goals, first_grid_win: meter(board.purpleCount, 25, "max tiles", true) };
  }
  const levels = board?.levels ?? [];
  const moves = meter(board?.moves ?? 0, COLOR_MOVES, "moves", true);
  const score = board?.score ?? 0;
  return {
    ...goals,
    first_grid_win: moves,
    first_layer: meter(levels.filter(n => n >= 1).length, 25, "tiles", true),
    three_layers: meter(levels.filter(n => n >= gridTargets.triple).length, 25, `tiles at level ${gridTargets.triple}+`, true),
    full_spectrum: meter(board?.topLevel ?? 0, gridTargets.spectrum, "levels", true),
    grid_century: meter(score, gridTargets.century, "points", true),
    grid_platinum: score >= gridTargets.platinum ? moves : meter(score, gridTargets.platinum, "points", true),
    grid_solo: board?.hintsUsed ? "Hint used today · Try tomorrow" : moves,
  };
}

function chainProgress(day: string | undefined, stats: GameStats, streak: number): Goals {
  const totals = counters(stats, streak);
  const goals: Goals = {};
  for (const [id, [field, target, unit]] of Object.entries(chainGoals)) {
    goals[id] = meter(totals[field], target, unit);
  }
  const { wonOnSaturday, wonOnSunday } = stats.extended;
  goals.weekend_warrior = meter(Number(!!wonOnSaturday) + Number(!!wonOnSunday), 2, "weekend days");
  if (!day) return goals;
  const completed = [loadGameState(4), loadGameState(5)].filter(s => s?.date === day && s.completed);
  const wins = completed.filter(savedWin);
  function pair(count: number) {
    return count < completed.length ? "Try both lengths again tomorrow" : meter(count, 2, "lengths", true);
  }
  goals.both_lengths = pair(wins.length);
  goals.hard_mode_both = pair(wins.filter(s => s.hard === true).length);
  goals.double_perfect = pair(wins.filter(s => s.baseline > 0 && s.moves.length <= s.baseline).length);
  goals.daily_sweep = pair(wins.filter(s => s.baseline > 0 && s.moves.length <= s.baseline + 1).length);
  return goals;
}

export function badgeList(game: AwardGame, book: AwardBook, stats: GameStats, streak: number, day?: string) {
  const goals = game === "chain" ? chainProgress(day, stats, streak) : gridProgress(day);
  return Object.values(catalogs[game])
    .filter(b => !retired.has(b.id))
    .map(b => {
      const earned = b.id in book;
      const goal = earned ? undefined : goals[b.id];
      const progress = typeof goal === "object" ? goal : undefined;
      const note = typeof goal === "string" ? goal : undefined;
      return { ...b, earned, day: book[b.id], progress, note, fraction: progress ? progress.value / progress.target : 0 };
    })
    .sort((a, b) => Number(b.earned) - Number(a.earned) ||
      (b.day ?? "").localeCompare(a.day ?? "") || Number(!!a.note) - Number(!!b.note) || b.fraction - a.fraction);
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
  for (const [state, other] of [[four, five], [five, four]]) {
    if (!savedWin(state)) continue;
    if (Array.isArray(state.awards)) saveChainAchievements(state.awards, state.date);
    const ids = checkChainAchievements({
      totalWins: 1, currentStreak: 0, ...chainFinish(state, other),
    });
    saveChainAchievements(ids, state.date);
  }
  saveChainAchievements(chain);

  const g = loadGridStats();
  const grid: string[] = [];
  function fromResult(info: Partial<GridResult>) {
    if (info.rules === "colors" && info.moves !== COLOR_MOVES) return [];
    return checkGridAchievements({
      rules: info.rules, score: info.score, hintsUsed: info.hintsUsed, layers: info.layers,
      topLevel: info.topLevel, won: true, moves: info.moves, wordsSubmitted: info.wordsUsed ?? info.moves,
      timeMs: info.timeToCompleteMs, longestWord: info.longestWord ?? 0, chargedWord: info.chargedWord,
      usedCorner: info.usedCorner === true, usedDiagonal: info.usedDiagonal === true, usedPowerTile: info.usedPowerTile === true,
    });
  }
  if (g.colorRounds > 0) {
    grid.push(...fromResult({
      rules: "colors", moves: COLOR_MOVES, score: g.bestColorScore, layers: g.bestColorLayers,
    }));
  }
  if (g.gamesCompleted > 0) grid.push("first_grid_win");
  grid.push(...fromResult({ moves: g.bestMoves }));
  if (g.longestWord?.length >= gridTargets.longWord || g.sevenPlusLetterWords > 0) grid.push("long_word_finder");
  if (g.longestWord?.length >= gridTargets.monster) grid.push("monster_chain");
  if (g.totalPowerUses > 0) grid.push("power_player");
  for (const win of g.completedGames) {
    if (validDay(win.dateSeed)) saveGridAchievements(fromResult(win), win.dateSeed);
  }
  for (const date of new Set([day, g.lastPlayedDate, g.lastWinDate])) {
    if (!validDay(date)) continue;
    const board = loadGridGameState(date);
    const facts = gridSnapshot(board, date);
    if (!facts) continue;
    const ids = checkGridAchievements(facts);
    saveGridAchievements(ids, date);
  }
  saveGridAchievements(grid);
}

// Portable badge-only backup. Deliberately exclude email addresses, settings,
// game answers and scores. A restore can never reset a daily or extend a streak.
export function badgeBackup() {
  function ordered(game: AwardGame) {
    const book = collection(game);
    return Object.fromEntries(Object.keys(book).sort().map(id => [id, book[id]]));
  }
  return JSON.stringify({ format: "morph-badges", version: 1, chain: ordered("chain"), grid: ordered("grid") }, null, 2);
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
