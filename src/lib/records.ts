import { localData } from "./localData";
import { loadGameState, loadStats, saveGameState, saveStats } from "./storage";
import { getYesterday } from "./dateUtils";
import {
  loadGridGameState, loadGridStats, recordCascadeUpgrade, recordGridLoss, recordGridPlayStart,
  recordGridSubmit, recordGridWin, saveGridGameState,
} from "./gridStorage";
import {
  checkChainAchievements, getChainAchievements, getNewChainAchievements, saveChainAchievements, wordTraits,
} from "./chainAchievements";
import {
  checkGridAchievements, getGridAchievements, getNewGridAchievements, saveGridAchievements,
} from "./gridAchievements";
import type { ChainRound } from "./chain/round";
import type { ChainPuzzle } from "./gameLogic";
import type { advanceGrid } from "./grid/round";

export function readLocal<T>(key: string): T | null {
  try { return JSON.parse(localData.getItem(key) ?? "null"); }
  catch { return null; }
}

export function saveLocal(key: string, data: unknown) {
  try { localData.setItem(key, JSON.stringify(data)); }
  catch { /* Private browsing may not provide storage. Play still works. */ }
}

export function liveStreak(last: string | undefined | null, streak: number, day: string) {
  return last === day || last === getYesterday(day) ? streak : 0;
}

// One result per daily. A win on either length extends the calendar streak
// once, even if the other puzzle was lost earlier that day.
export function recordChain(p: ChainPuzzle, state: ChainRound, hadWorseMove: boolean) {
  const { date, wordLength } = p;
  const old = loadGameState(wordLength);
  if (old?.date === date && old.completed) return { ...state, awards: [] };
  if (!state.completed) {
    saveGameState(state);
    return state;
  }
  const stats = loadStats();
  const length = stats.byLength[wordLength];
  const all = stats.overall;
  const ext = stats.extended;
  const moves = state.moves.length;
  const other = loadGameState(wordLength === 4 ? 5 : 4);
  const both = !!(other?.date === date && other.won && state.won);
  const seconds = Math.max(0, Math.floor((Date.now() - state.startTime) / 1000));
  const yesterday = getYesterday(date);
  for (const bucket of [all, length]) {
    bucket.played++;
    if (state.won) {
      bucket.won++;
      bucket.distribution[moves - 1] = (bucket.distribution[moves - 1] ?? 0) + 1;
    }
  }
  const previousWin = stats.lastWinDate ?? (all.currentStreak ? stats.lastPlayedDate : undefined);
  length.currentStreak = state.won
    ? ((length.lastPlayedDate ?? stats.lastPlayedDate) === yesterday ? length.currentStreak : 0) + 1 : 0;
  length.maxStreak = Math.max(length.currentStreak, length.maxStreak);
  length.lastPlayedDate = date;
  if (state.won) {
    if (previousWin !== date) all.currentStreak = previousWin === yesterday ? all.currentStreak + 1 : 1;
    all.maxStreak = Math.max(all.currentStreak, all.maxStreak);
    stats.lastWinDate = date;
    ext.clutchWins += Number(moves === p.maxMoves);
    ext.totalUnderPar += Number(moves < state.baseline + 2);
    ext.totalSpeedSolves += Number(seconds < 60);
    const day = new Date(date).getUTCDay();
    ext.wonOnSunday ||= day === 0;
    ext.wonOnSaturday ||= day === 6;
    ext.uniqueWordsUsed = Array.from(new Set([...ext.uniqueWordsUsed, ...state.moves.map(m => m.to)]));
  } else {
    stats.lastWinDate = previousWin;
    if (other?.date === date && other.completed && !other.won) all.currentStreak = 0;
  }
  stats.lastPlayedDate = date;
  all.hardModeStreak = ext.hardModeStreak = state.won && state.hard ? ext.hardModeStreak + 1 : 0;
  const perfect = both && moves <= state.baseline && other.moves.length <= other.baseline;
  const earned = checkChainAchievements({
    ...ext, wordLength, unassisted: !state.hintsUsed && !state.revealsUsed, movesUsed: moves, won: state.won, minDistance: state.baseline, maxMoves: p.maxMoves,
    hardMode: state.hard, currentStreak: all.currentStreak, totalWins: all.won, wonBothToday: both,
    bothHard: both && state.hard && other.hard, timeElapsedSeconds: seconds, hadWorseMove,
    bothUnderPar: both && moves < state.baseline + 2 && other.moves.length < other.baseline + 2,
    perfectSolves4L: Number(perfect), perfectSolves5L: Number(perfect),
    uniqueWordsUsed: ext.uniqueWordsUsed.length, hourOfDay: new Date().getHours(),
    ...wordTraits(state.moves),
  });
  const awards = getNewChainAchievements(earned, getChainAchievements());
  const result = { ...state, awards };
  saveStats(stats);
  saveGameState(result);
  if (awards.length) saveChainAchievements(awards, date);
  return result;
}

export function recordGrid(step: NonNullable<ReturnType<typeof advanceGrid>>) {
  const { next, word, tiles, bonus, points } = step;
  const { dailySeed: dateSeed, moves, submittedWords } = next;
  const stored = loadGridGameState(dateSeed);
  if (stored?.isEnded || stored?.moves >= moves) return next;
  recordGridPlayStart(dateSeed);
  recordGridSubmit(word, points.power > 0, tiles.filter(t => t.stabilized).length);
  if (bonus.length) recordCascadeUpgrade(bonus.length);
  const timeMs = Math.max(0, Date.now() - next.startTime);
  const topLevel = Math.max(...next.grid.flat().map(t => t.progress));
  if (next.isEnded) {
    if (next.rules === "colors") next.newBest = next.score > loadGridStats().bestColorScore;
    const payload = {
      dateSeed, moves, wordsUsed: moves, timeToCompleteMs: timeMs,
      rules: next.rules, hintsUsed: next.hintsUsed, layers: next.layers, topLevel,
    };
    if (next.isWin) recordGridWin({ ...payload, score: next.score });
    else recordGridLoss({ ...payload, purpleCount: next.purpleCount });
  }
  // Word and tile feats count as soon as a daily move is accepted.
  // Carry this board's list forward so the end screen includes earlier feats.
  const stats = loadGridStats();
  const earned = checkGridAchievements({
    ...next, topLevel, won: next.isWin, wordsSubmitted: moves, timeMs,
    longestWord: Math.max(...submittedWords.map(w => w.word.length)),
    currentStreak: stats.streakDays, totalWins: stats.gamesCompleted, mutationCount: moves,
    usedPowerTile: !!next.usedPowerTile, usedCorner: !!next.usedCorner, usedDiagonal: !!next.usedDiagonal,
  });
  const fresh = getNewGridAchievements(earned, getGridAchievements());
  const prior = Array.isArray(stored?.awards) ? stored.awards : [];
  next.awards = [...new Set([...prior, ...fresh])];
  if (fresh.length) saveGridAchievements(fresh, dateSeed);
  saveGridGameState(next);
  return next;
}
