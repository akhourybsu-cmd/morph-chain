import { localData } from "./localData";
export interface LengthStats {
  lastPlayedDate?: string;
  played: number;
  won: number;
  currentStreak: number;
  maxStreak: number;
  distribution: number[]; // index = moves-1
}

export interface GameStats {
  overall: {
    played: number;
    won: number;
    currentStreak: number;
    maxStreak: number;
    distribution: number[];
    hardModeStreak: number;
  };
  byLength: {
    4: LengthStats;
    5: LengthStats;
  };
  lastPlayedDate?: string;
  lastWinDate?: string;
  extended: ExtendedStats;
}

export interface ExtendedStats {
  totalUnderPar: number;
  totalSpeedSolves: number;   // puzzles solved in <60s
  clutchWins: number;         // won on the last available move
  uniqueWordsUsed: string[];  // all unique intermediate words across all sessions
  hardModeStreak: number;     // consecutive hard-mode wins
  wonOnSaturday: boolean;
  wonOnSunday: boolean;
}

export interface GameSettings {
  hardMode: boolean;
  colorblindMode: boolean;
  vibration: boolean;
  backgroundTheme?: string;
  useOnScreenKeyboard?: boolean;
}

export interface GameState {
  baseline?: number;
  maxMoves?: number;
  hadWorseMove?: boolean;
  clockStarted?: boolean;
  modeLocked?: boolean;
  startTime?: number;
  hintsUsed?: number;
  hintedAt?: string;
  helpByPath?: Record<string, "nudge" | "reveal">;
  revealsUsed?: number;
  revealedAt?: string;
  hard?: boolean;
  goal?: string;
  puzzleIndex?: number;
  awards?: string[];
  schemaVersion?: number;
  date: string;
  wordLength: number;
  moves: Array<{
    from: string;
    to: string;
    timestamp: string;
  }>;
  completed: boolean;
  won: boolean;
}

// Version 2 move histories are still readable. New fields are optional.
export const SCHEMA_VERSION = 2;

// Game version - increment this to force reset for all users
export const GAME_VERSION = "3.0.0"; // Core spec alignment - removed combo/power-ups, 6L

const STATS_KEY = "morphchain_stats";
const SETTINGS_KEY = "morphchain_settings";
const STATE_KEY = "morphchain_state";
const VERSION_KEY = "morphchain_version";

const createEmptyLengthStats = (): LengthStats => ({
  played: 0,
  won: 0,
  currentStreak: 0,
  maxStreak: 0,
  distribution: Array(14).fill(0),
});

const createEmptyExtendedStats = (): ExtendedStats => ({
  totalUnderPar: 0,
  totalSpeedSolves: 0,
  clutchWins: 0,
  uniqueWordsUsed: [],
  hardModeStreak: 0,
  wonOnSaturday: false,
  wonOnSunday: false,
});

export const loadStats = (): GameStats => {
  const empty = (): GameStats => ({
    overall: {
      played: 0,
      won: 0,
      currentStreak: 0,
      maxStreak: 0,
      distribution: Array(14).fill(0),
      hardModeStreak: 0,
    },
    byLength: {
      4: createEmptyLengthStats(),
      5: createEmptyLengthStats(),
    },
    extended: createEmptyExtendedStats(),
  });

  try {
    const stored = localData.getItem(STATS_KEY);
    if (!stored) return empty();

    const parsed = JSON.parse(stored);

    // Migrate old flat stats format
    const defaults = empty();
    const overall = parsed.overall ?? parsed;
    const byLength = parsed.byLength ?? {};
    const count = (value: number) => Number.isSafeInteger(value) && value > 0 ? value : 0;
    const words = parsed.extended?.uniqueWordsUsed;
    const normalized = (bucket?: LengthStats): LengthStats => ({
      lastPlayedDate: bucket?.lastPlayedDate,
      played: count(bucket?.played), won: count(bucket?.won),
      currentStreak: count(bucket?.currentStreak), maxStreak: count(bucket?.maxStreak),
      distribution: Array.from({ length: 14 }, (_, i) => count(bucket?.distribution?.[i])),
    });
    const hardModeStreak = count(parsed.extended?.hardModeStreak ?? overall.hardModeStreak);
    return {
      lastPlayedDate: parsed.lastPlayedDate, lastWinDate: parsed.lastWinDate,
      overall: { ...normalized(overall), hardModeStreak },
      byLength: { 4: normalized(byLength[4]), 5: normalized(byLength[5]) },
      extended: {
        ...defaults.extended, ...parsed.extended, hardModeStreak,
        totalUnderPar: count(parsed.extended?.totalUnderPar),
        totalSpeedSolves: count(parsed.extended?.totalSpeedSolves),
        clutchWins: count(parsed.extended?.clutchWins),
        uniqueWordsUsed: Array.isArray(words) ? words.filter(w => typeof w === "string") : [],
      },
    };
  } catch {
    return empty();
  }
};

export const saveStats = (stats: GameStats): void => {
  try {
    localData.setItem(STATS_KEY, JSON.stringify(stats));
  } catch (error) {
    console.error("Failed to save stats:", error);
  }
};

export const loadSettings = (): GameSettings => {
  try {
    const stored = localData.getItem(SETTINGS_KEY);
    if (!stored) {
      return {
        hardMode: false,
        colorblindMode: false,
        vibration: true,
        backgroundTheme: "midnight",
        useOnScreenKeyboard: false,
      };
    }
    const parsed = JSON.parse(stored);
    return {
      ...parsed,
      hardMode: parsed.hardMode === true,
      colorblindMode: parsed.colorblindMode === true,
      backgroundTheme: parsed.backgroundTheme || "midnight",
      useOnScreenKeyboard: parsed.useOnScreenKeyboard ?? false,
    };
  } catch {
    return {
      hardMode: false,
      colorblindMode: false,
      vibration: true,
      backgroundTheme: "midnight",
      useOnScreenKeyboard: false,
    };
  }
};

export const saveSettings = (settings: GameSettings): void => {
  try {
    localData.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error("Failed to save settings:", error);
  }
};

export const loadGameState = (wordLength: number): GameState | null => {
  try {
    const key = `${STATE_KEY}_${wordLength}`;
    const stored = localData.getItem(key);
    if (!stored) return null;

    const parsed = JSON.parse(stored);

    if (parsed?.schemaVersion !== SCHEMA_VERSION || parsed.wordLength !== wordLength ||
        !Array.isArray(parsed.moves) || typeof parsed.date !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
};

export const saveGameState = (state: GameState): void => {
  try {
    const key = `${STATE_KEY}_${state.wordLength}`;
    const stateWithSchema = { ...state, schemaVersion: SCHEMA_VERSION };
    localData.setItem(key, JSON.stringify(stateWithSchema));
  } catch (error) {
    console.error("Failed to save game state:", error);
  }
};

export const clearGameState = (wordLength: number): void => {
  try {
    const key = `${STATE_KEY}_${wordLength}`;
    localData.removeItem(key);
  } catch (error) {
    console.error("Failed to clear game state:", error);
  }
};

export const resetAllData = (): void => {
  try {
    localData.removeItem(STATS_KEY);
    localData.removeItem(SETTINGS_KEY);
    localData.removeItem(`${STATE_KEY}_4`);
    localData.removeItem(`${STATE_KEY}_5`);
    localData.removeItem(`${STATE_KEY}_6`); // Clean up old 6L data
    localData.removeItem("morphchain_word_disputes");
    localData.setItem(VERSION_KEY, GAME_VERSION);
    console.log(`All game data reset to version ${GAME_VERSION}`);
  } catch (error) {
    console.error("Failed to reset data:", error);
  }
};
