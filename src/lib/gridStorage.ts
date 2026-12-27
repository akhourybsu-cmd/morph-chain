import { gridLimit, gridSnapshot } from "./grid/snapshot";
import { COLOR_MOVES, colorMedal, type GridRules } from "./grid/colors";
import { localData } from "./localData";
// Grid-specific storage for stats and leaderboard
import type { Tile } from './grid/gridGenerator';
import { loadTieredProgress, saveTieredProgress, TieredProgress, getMedalForMoves, MedalType } from './gridAchievements';

export interface SubmittedWord {
  freed?: number;
  layerPoints?: number;
  power?: number;
  word: string;
  timestamp: number;
  score?: number;
  bonus?: number;
}

export interface GridLBEntry {
  id: string;
  dateSeed: string;
  moves: number;
  wordsUsed: number;
  timeToCompleteMs?: number;
  completedAt: string;
  deviceAlias?: string;
  score?: number;
}

export interface MedalCounts {
  platinum: number;
  gold: number;
  silver: number;
  bronze: number;
}

export interface GridResult {
  dateSeed: string;
  moves: number;
  wordsUsed: number;
  timeToCompleteMs?: number;
  score?: number;
  rules?: GridRules;
  layers?: number;
  hintsUsed?: number;
  topLevel?: number;
  longestWord?: number;
  usedPowerTile?: boolean;
  usedCorner?: boolean;
  usedDiagonal?: boolean;
  chargedWord?: boolean;
}

export interface GridStats {
  bestColorScore: number;
  bestColorLayers: number;
  colorRounds: number;
  gamesPlayed: number;
  gamesCompleted: number;
  gamesLost: number;
  bestMoves: number | null;
  bestScore: number;
  bestMovesDate: string | null;
  avgMovesCompleted: number | null;
  medianMovesCompleted: number | null;
  completionRate: number;
  longestWord: string | null;
  mostUsedLetter: string | null;
  letterCounts?: Record<string, number>;
  totalWordsAllGames: number;
  totalPowerUses: number;
  totalStabilizedFreed: number;
  movesHistogram: Record<string, number>;
  streakDays: number;
  maxStreakDays: number;
  lastPlayedDate: string | null;
  lastWinDate: string | null;
  lastLossDate?: string;
  completedGames: Array<GridResult & { completedAt: string }>;
  // Tiered achievement tracking
  totalCascadeUpgrades: number;
  sixLetterWords: number;
  sevenPlusLetterWords: number;
  // Medal tracking
  medals: MedalCounts;
}

const GRID_STATS_KEY = 'morphGrid_stats';
const GRID_ALIAS_KEY = 'morphGrid_alias';
const GRID_LEADERBOARD_KEY = 'morphGrid_leaderboard';
const GRID_GAME_STATE_KEY = 'morphGrid_gameState';

const DEFAULT_MEDALS: MedalCounts = {
  platinum: 0,
  gold: 0,
  silver: 0,
  bronze: 0,
};

export const loadGridStats = (): GridStats => {
  const defaults: GridStats = {
    bestColorScore: 0, bestColorLayers: 0, colorRounds: 0,
    gamesPlayed: 0,
    gamesCompleted: 0,
    gamesLost: 0,
    bestMoves: null,
    bestScore: 0,
    bestMovesDate: null,
    avgMovesCompleted: null,
    medianMovesCompleted: null,
    completionRate: 0,
    longestWord: null,
    mostUsedLetter: null,
    totalWordsAllGames: 0,
    totalPowerUses: 0,
    totalStabilizedFreed: 0,
    movesHistogram: {},
    streakDays: 0,
    maxStreakDays: 0,
    lastPlayedDate: null,
    lastWinDate: null,
    completedGames: [],
    totalCascadeUpgrades: 0,
    sixLetterWords: 0,
    sevenPlusLetterWords: 0,
    medals: { ...DEFAULT_MEDALS },
  };
  try {
    const parsed = JSON.parse(localData.getItem(GRID_STATS_KEY) ?? "null");
    if (!parsed) return defaults;
    return {
      ...defaults, ...parsed, medals: { ...defaults.medals, ...parsed.medals },
      completedGames: Array.isArray(parsed.completedGames) ? parsed.completedGames.filter(g => Number.isInteger(g?.moves)) : [],
    };
  } catch { return defaults; }
};

export const saveGridStats = (stats: GridStats): void => {
  try {
    localData.setItem(GRID_STATS_KEY, JSON.stringify(stats));
  } catch (e) {
    console.error('Error saving Grid stats:', e);
  }
};

export const loadGridAlias = (): string | null => {
  try {
    return localData.getItem(GRID_ALIAS_KEY);
  } catch (e) {
    console.error('Error loading Grid alias:', e);
    return null;
  }
};

export const saveGridAlias = (alias: string): void => {
  try {
    localData.setItem(GRID_ALIAS_KEY, alias);
  } catch (e) {
    console.error('Error saving Grid alias:', e);
  }
};

export const loadGridLeaderboard = (dateSeed: string): GridLBEntry[] => {
  try {
    const saved = localData.getItem(`${GRID_LEADERBOARD_KEY}_${dateSeed}`);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error('Error loading Grid leaderboard:', e);
  }
  return [];
};

export const saveGridLeaderboard = (dateSeed: string, entries: GridLBEntry[]): void => {
  try {
    localData.setItem(`${GRID_LEADERBOARD_KEY}_${dateSeed}`, JSON.stringify(entries));
  } catch (e) {
    console.error('Error saving Grid leaderboard:', e);
  }
};

export const addGridLeaderboardEntry = (entry: GridLBEntry): void => {
  const entries = loadGridLeaderboard(entry.dateSeed);
  
  // Check if entry already exists for this device
  const existingIndex = entries.findIndex(e => e.id === entry.id);
  
  if (existingIndex >= 0) {
    // Update if better
    if (entry.moves < entries[existingIndex].moves) {
      entries[existingIndex] = entry;
    }
  } else {
    entries.push(entry);
  }
  
  // Sort by moves (asc), then time (asc), then completedAt (asc)
  entries.sort((a, b) => {
    if (a.moves !== b.moves) return a.moves - b.moves;
    if (a.timeToCompleteMs && b.timeToCompleteMs && a.timeToCompleteMs !== b.timeToCompleteMs) {
      return a.timeToCompleteMs - b.timeToCompleteMs;
    }
    return new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime();
  });
  
  saveGridLeaderboard(entry.dateSeed, entries);
};

const getHistogramBucket = (moves: number): string => {
  if (moves <= 10) return '0-10';
  if (moves <= 15) return '11-15';
  if (moves <= 20) return '16-20';
  if (moves <= 25) return '21-25';
  if (moves <= 30) return '26-30';
  return '30+';
};

const calculateMedian = (values: number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
};

/**
 * Records the start of a Grid game play session
 * Only increments games played once per unique date
 */
export const recordGridPlayStart = (dateSeed: string): void => {
  try {
    const stats = loadGridStats();
    
    // Only increment if new date
    if (stats.lastPlayedDate !== dateSeed) {
      stats.gamesPlayed += 1;
      stats.completionRate = stats.gamesCompleted / stats.gamesPlayed;
      stats.lastPlayedDate = dateSeed;
      saveGridStats(stats);

    }
  } catch (e) {
    console.error('Error recording Grid play start:', e);
  }
};

/**
 * Records stats for each word submitted in Grid
 * Tracks total words, power-up usage, stabilized tiles, and letter frequency
 */
export const recordGridSubmit = (word: string, powerTiles: number | boolean, stabilizedFreed: number): void => {
  try {
    const stats = loadGridStats();
    
    stats.totalWordsAllGames += 1;
    // Older callers supplied a yes/no flag. A color move may use two bolts.
    stats.totalPowerUses += powerTiles === 2 ? 2 : Number(powerTiles === true || powerTiles === 1);
    stats.totalStabilizedFreed += stabilizedFreed;
    
    // Track word length for tiered achievements
    if (word.length === 6) {
      stats.sixLetterWords = (stats.sixLetterWords || 0) + 1;
    }
    if (word.length >= 7) {
      stats.sevenPlusLetterWords = (stats.sevenPlusLetterWords || 0) + 1;
    }
    
    // Track longest word
    if (!stats.longestWord || word.length > stats.longestWord.length) {
      stats.longestWord = word;
    }
    
    // Track most used letter across all words
    const letters = stats.letterCounts ??= {};
    for (const char of word.toUpperCase()) {
      letters[char] = (letters[char] || 0) + 1;
    }
    const mostUsed = Object.entries(letters).sort((a, b) => b[1] - a[1])[0];
    if (mostUsed) {
      stats.mostUsedLetter = mostUsed[0];
    }
    
    saveGridStats(stats);
    
    // Update tiered progress
    const tiered = loadTieredProgress();
    tiered.total_words += 1;
    if (word.length === 6) {
      tiered.long_words += 1;
    }
    if (word.length >= 7) {
      tiered.epic_words += 1;
    }
    saveTieredProgress(tiered);
  } catch (e) {
    console.error('Error recording Grid submit:', e);
  }
};

/**
 * Records cascade upgrades for tiered achievements
 */
export const recordCascadeUpgrade = (count: number): void => {
  try {
    const stats = loadGridStats();
    stats.totalCascadeUpgrades = (stats.totalCascadeUpgrades || 0) + count;
    saveGridStats(stats);
    
    const tiered = loadTieredProgress();
    tiered.cascade_upgrades += count;
    saveTieredProgress(tiered);
  } catch (e) {
    console.error('Error recording cascade upgrade:', e);
  }
};

/**
 * Records a Grid game win/completion
 * Updates all completion stats, streaks, and leaderboard
 */
export const recordGridWin = (payload: GridResult, finishedAt?: number): void => {
  const completedAt = new Date(Number.isFinite(finishedAt) && Math.abs(finishedAt) <= 8640000000000000
    ? finishedAt : Date.now()).toISOString();
  try {
    const stats = loadGridStats();
    const alias = loadGridAlias();
    
    if (stats.lastWinDate === payload.dateSeed ||
        (payload.rules === "colors" && (payload.moves !== COLOR_MOVES || payload.wordsUsed !== COLOR_MOVES))) return;
    stats.gamesCompleted += 1;
    const colors = payload.rules === "colors";
    // Keep personal bests in their original units. A 15-word score cannot
    // replace a Classic record for fewest moves or its old point total.
    if (colors) {
      stats.colorRounds++;
      stats.bestColorScore = Math.max(stats.bestColorScore, payload.score ?? 0);
      stats.bestColorLayers = Math.max(stats.bestColorLayers, payload.layers ?? 0);
    } else {
      stats.bestScore = Math.max(stats.bestScore, payload.score ?? 0);
      if (stats.bestMoves === null || payload.moves < stats.bestMoves) {
        stats.bestMoves = payload.moves;
        stats.bestMovesDate = payload.dateSeed;
      }
    }
    stats.completedGames.push({ ...payload, completedAt });

    // Keep only last 30
    if (stats.completedGames.length > 30) {
      stats.completedGames = stats.completedGames.slice(-30);
    }
    
    if (!colors) {
      const bucket = getHistogramBucket(payload.moves);
      stats.movesHistogram[bucket] = (stats.movesHistogram[bucket] || 0) + 1;
      const completedMoves = stats.completedGames.filter(g => g.rules !== "colors").map(g => g.moves);
      stats.avgMovesCompleted = completedMoves.reduce((a, b) => a + b, 0) / completedMoves.length;
      stats.medianMovesCompleted = calculateMedian(completedMoves);
    }

    // Calculate completion rate
    stats.completionRate = stats.gamesPlayed > 0 ? stats.gamesCompleted / stats.gamesPlayed : 0;
    
    // Update streak - consecutive daily wins
    const today = payload.dateSeed;
    const yesterday = new Date(new Date(today).getTime() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    if (stats.lastWinDate === yesterday) {
      stats.streakDays += 1;
    } else if (stats.lastWinDate !== today) {
      stats.streakDays = 1;
    }
    
    // Track max streak
    stats.maxStreakDays = Math.max(stats.maxStreakDays || 0, stats.streakDays);
    
    const medal = colors ? colorMedal(payload.score ?? 0) : getMedalForMoves(payload.moves, true);
    if (medal !== 'none') {
      stats.medals[medal] += 1;

    }
    
    stats.lastWinDate = today;
    stats.lastPlayedDate = today;
    
    saveGridStats(stats);

    
    // Update tiered progress
    const tiered = loadTieredProgress();
    tiered.grid_wins += 1;
    tiered.win_streak = stats.streakDays;
    tiered.max_win_streak = Math.max(tiered.max_win_streak, stats.streakDays);
    
    // Track efficiency wins
    if (!colors && payload.moves <= 15) tiered.efficient_wins_15 += 1;
    if (!colors && payload.moves <= 12) tiered.efficient_wins_12 += 1;
    if (!colors && payload.moves <= 10) tiered.efficient_wins_10 += 1;
    if (!colors && payload.moves <= 8) tiered.efficient_wins_8 += 1;
    
    // Track speed wins
    if (payload.timeToCompleteMs) {
      if (payload.timeToCompleteMs < 5 * 60 * 1000) tiered.speed_wins_5min += 1;
      if (payload.timeToCompleteMs < 3 * 60 * 1000) tiered.speed_wins_3min += 1;
      if (payload.timeToCompleteMs < 2 * 60 * 1000) tiered.speed_wins_2min += 1;
      if (payload.timeToCompleteMs < 90 * 1000) tiered.speed_wins_90sec += 1;
    }
    
    saveTieredProgress(tiered);
    
    // The legacy board ranks by fewest moves and cannot compare color scores.
    if (!colors) addGridLeaderboardEntry({
      id: crypto.randomUUID(),
      dateSeed: payload.dateSeed,
      moves: payload.moves,
      wordsUsed: payload.wordsUsed,
      timeToCompleteMs: payload.timeToCompleteMs,
      completedAt,
      deviceAlias: alias || undefined,
      score: payload.score,
    });
  } catch (e) {
    console.error('Error recording Grid win:', e);
  }
};

/**
 * Records a Grid game loss (ran out of moves)
 */
export const recordGridLoss = (payload: {
  dateSeed: string;
  moves: number;
  wordsUsed: number;
  purpleCount: number;
  timeToCompleteMs?: number;
}): void => {
  try {
    const stats = loadGridStats();
    
    if (stats.lastLossDate === payload.dateSeed) return;
    stats.lastLossDate = payload.dateSeed;
    stats.gamesLost = (stats.gamesLost || 0) + 1;
    
    // Reset streak on loss
    stats.streakDays = 0;
    
    // Update completion rate
    stats.completionRate = stats.gamesPlayed > 0 ? stats.gamesCompleted / stats.gamesPlayed : 0;
    
    saveGridStats(stats);

    
    // Reset streak in tiered progress
    const tiered = loadTieredProgress();
    tiered.win_streak = 0;
    saveTieredProgress(tiered);
  } catch (e) {
    console.error('Error recording Grid loss:', e);
  }
};

export interface GridGameState {
  rules?: GridRules;
  layers?: number;
  newBest?: boolean;
  grid: Tile[][];
  selected: Tile[];
  submittedWords: SubmittedWord[];
  moves: number;
  purpleCount: number;
  dailySeed: string;
  morphCount: number;
  stabilizationCount: number;
  clockStarted?: boolean;
  startTime: number;
  isEnded?: boolean;
  isWin?: boolean;
  score?: number;
  rngState?: number;
  route?: number[];
  hintsUsed?: number;
  hintedAt?: number;
  usedPowerTile?: boolean;
  usedCorner?: boolean;
  usedDiagonal?: boolean;
  reusedMaxTile?: boolean;
  awards?: string[];
}

// A board contains 25 tiles and a word log. Keep a rolling cache, so years
// of daily play cannot exhaust storage. Lifetime totals, badges, cloud rows
// and the pending upload queue are independent of these board copies.
export const cacheGridBoard = (state: GridGameState) => {
  const day = state.dailySeed;
  const key = GRID_GAME_STATE_KEY + "_" + day;
  const value = JSON.stringify(state);
  if (localData.getItem(key) === value) return;
  if (/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    let dates: string[] = [];
    try {
      const raw = JSON.parse(localData.getItem("morphGrid_cacheDays") ?? "[]");
      if (Array.isArray(raw)) dates = raw.filter(d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d));
    } catch { /* Start a new index if an old reference was damaged. */ }
    if (!dates.includes(day)) {
      dates.push(day);
      while (dates.length > 32) localData.removeItem(GRID_GAME_STATE_KEY + "_" + dates.shift());
      localData.setItem("morphGrid_cacheDays", JSON.stringify(dates));
    }
  }
  localData.setItem(key,value);
};

export const saveGridGameState = (state: GridGameState): void => {
  try {
    cacheGridBoard(state);
  } catch (e) {
    console.error('Error saving Grid game state:', e);
  }
};

export const loadGridGameState = (dateSeed: string): GridGameState | null => {
  try {
    const saved = localData.getItem(`${GRID_GAME_STATE_KEY}_${dateSeed}`);
    if (saved) {
      const state: GridGameState = JSON.parse(saved);
      // Give the game picker, cross-tab checks and replay the same result as the board.
      const facts = gridSnapshot(state, dateSeed);
      if (!facts) return null;
      return { ...state, rules: facts.rules, score: facts.score, layers: facts.layers,
        isEnded: facts.won || facts.moves === gridLimit(facts.rules), isWin: facts.won };
    }
  } catch (e) {
    console.error('Error loading Grid game state:', e);
  }
  return null;
};

export const clearGridGameState = (dateSeed: string): void => {
  try {
    localData.removeItem(`${GRID_GAME_STATE_KEY}_${dateSeed}`);
  } catch (e) {
    console.error('Error clearing Grid game state:', e);
  }
};

export const resetGridStats = (): void => {
  localData.removeItem(GRID_STATS_KEY);
  // Clear all leaderboard entries
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(GRID_LEADERBOARD_KEY)) {
      localData.removeItem(key);
    }
  }
};
