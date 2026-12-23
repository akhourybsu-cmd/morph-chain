import { credit, readBook, validDay } from "./awardStore";
import { elapsedMs, easternHour } from "./dateUtils";
import type { GameState } from "./storage";
// Achievement system for Morph Chain
export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  flavorText: string;
}

export const CHAIN_ACHIEVEMENTS: Record<string, Achievement> = {
  // === FIRST MILESTONES ===
  first_win: {
    id: 'first_win',
    title: 'First Victory',
    description: 'Win the four-letter daily or five-letter bonus',
    icon: '🏆',
    flavorText: 'The journey begins!',
  },
  first_4l_win: {
    id: 'first_4l_win',
    title: 'Four Letter Start',
    description: 'Win the four-letter daily',
    icon: '4️⃣',
    flavorText: 'Mastering the basics!',
  },
  first_5l_win: {
    id: 'first_5l_win',
    title: 'Five Letter Start',
    description: 'Win the five-letter bonus',
    icon: '5️⃣',
    flavorText: 'Stepping up!',
  },

  double_swap: {
    id: 'double_swap',
    title: 'Two at Once',
    description: 'Use a Double Swap in a winning five-letter bonus chain',
    icon: '⚡',
    flavorText: 'Two letters, one move!',
  },

  // === PERFORMANCE ACHIEVEMENTS ===
  par_buster: {
    id: 'par_buster',
    title: 'Short and Sweet',
    description: 'Solve a puzzle within one move of Diamond',
    icon: '⭐',
    flavorText: 'Every move counts!',
  },
  unassisted: {
    id: 'unassisted',
    title: 'On Your Own',
    description: 'Solve a chain without a nudge or reveal',
    icon: '✨',
    flavorText: 'Every link was yours!',
  },
  perfect_solve: {
    id: 'perfect_solve',
    title: 'Diamond Chain',
    description: 'Find a shortest route with the available swaps',
    icon: '💎',
    flavorText: 'Optimal path found!',
  },
  double_perfect: {
    id: 'double_perfect',
    title: 'Double Diamond',
    description: 'Earn a Diamond on both lengths on the same day',
    icon: '💎💎',
    flavorText: 'Twice the perfection!',
  },
  three_under_par: {
    id: 'three_under_par',
    title: 'Birdie Master',
    description: 'Solve 3 puzzles within one move of Diamond',
    icon: '🐦',
    flavorText: 'Consistently excellent!',
  },
  ten_under_par: {
    id: 'ten_under_par',
    title: 'Eagle Eye',
    description: 'Solve 10 puzzles within one move of Diamond',
    icon: '🦅',
    flavorText: 'A true pathfinder!',
  },
  no_detours: {
    id: 'no_detours',
    title: 'No Detours',
    description: 'Win with no step in your chain that made the route longer',
    icon: '🎯',
    flavorText: 'Straight to the point!',
  },
  comeback_kid: {
    id: 'comeback_kid',
    title: 'Comeback Kid',
    description: 'Win after using more than 75% of your moves',
    icon: '🔄',
    flavorText: 'Never give up!',
  },
  close_call: {
    id: 'close_call',
    title: 'Close Call',
    description: 'Win on your last available move',
    icon: '😰',
    flavorText: 'That was close!',
  },

  // === SPEED ACHIEVEMENTS ===
  speed_solver: {
    id: 'speed_solver',
    title: 'Speed Solver',
    description: 'Solve a puzzle in under 60 seconds',
    icon: '⚡',
    flavorText: 'Lightning fast!',
  },
  blitz_solver: {
    id: 'blitz_solver',
    title: 'Blitz Solver',
    description: 'Solve a puzzle in under 30 seconds',
    icon: '💨',
    flavorText: 'Blazing speed!',
  },
  instant_win: {
    id: 'instant_win',
    title: 'Instant Win',
    description: 'Solve a puzzle in under 15 seconds',
    icon: '⏱️',
    flavorText: 'Did you even blink?',
  },
  consistent_speed: {
    id: 'consistent_speed',
    title: 'Consistent Speedster',
    description: 'Solve 5 puzzles in under 60 seconds each',
    icon: '🏃',
    flavorText: 'Always quick!',
  },

  // === STREAK ACHIEVEMENTS ===
  streak_starter: {
    id: 'streak_starter',
    title: 'Streak Starter',
    description: 'Win 3 days in a row',
    icon: '🔥',
    flavorText: 'Getting warmed up!',
  },
  week_warrior: {
    id: 'week_warrior',
    title: 'Week Warrior',
    description: 'Win 7 days in a row',
    icon: '⚔️',
    flavorText: 'A full week of wins!',
  },
  fortnight_fighter: {
    id: 'fortnight_fighter',
    title: 'Fortnight Fighter',
    description: 'Win 14 days in a row',
    icon: '🛡️',
    flavorText: 'Two weeks strong!',
  },
  daily_devotee: {
    id: 'daily_devotee',
    title: 'Daily Devotee',
    description: 'Win 30 days in a row',
    icon: '📅',
    flavorText: 'A month of mastery!',
  },
  streak_guardian: {
    id: 'streak_guardian',
    title: 'Streak Guardian',
    description: 'Win 60 days in a row',
    icon: '🏛️',
    flavorText: 'Two months of dedication!',
  },
  streak_legend: {
    id: 'streak_legend',
    title: 'Streak Legend',
    description: 'Win 100 days in a row',
    icon: '👑',
    flavorText: 'Legendary consistency!',
  },

  // === TOTAL WINS ACHIEVEMENTS ===
  ten_wins: {
    id: 'ten_wins',
    title: 'Getting Started',
    description: 'Win 10 total puzzles',
    icon: '🔟',
    flavorText: 'Double digits!',
  },
  twenty_five_wins: {
    id: 'twenty_five_wins',
    title: 'Quarter Century',
    description: 'Win 25 total puzzles',
    icon: '🎖️',
    flavorText: 'A quarter of the way!',
  },
  fifty_wins: {
    id: 'fifty_wins',
    title: 'Half Century',
    description: 'Win 50 total puzzles',
    icon: '🎗️',
    flavorText: 'Halfway to 100!',
  },
  centurion: {
    id: 'centurion',
    title: 'Centurion',
    description: 'Win 100 total puzzles',
    icon: '💯',
    flavorText: 'Master morpher!',
  },
  double_centurion: {
    id: 'double_centurion',
    title: 'Double Centurion',
    description: 'Win 200 total puzzles',
    icon: '🏅',
    flavorText: 'Dedication personified!',
  },
  five_hundred_club: {
    id: 'five_hundred_club',
    title: '500 Club',
    description: 'Win 500 total puzzles',
    icon: '🎯',
    flavorText: 'Elite status achieved!',
  },

  // === DAILY CHALLENGES ===
  both_lengths: {
    id: 'both_lengths',
    title: 'Double Dipper',
    description: 'Win the daily and bonus on the same day',
    icon: '✌️',
    flavorText: 'Twice the fun!',
  },
  daily_sweep: {
    id: 'daily_sweep',
    title: 'Chain Sweep',
    description: 'Finish both lengths within one move of Diamond on the same day',
    icon: '🧹',
    flavorText: 'Clean sweep!',
  },
  morning_person: {
    id: 'morning_person',
    title: 'Morning Person',
    description: 'Win before 8 AM Eastern',
    icon: '🌅',
    flavorText: 'Early bird gets the word!',
  },
  night_owl: {
    id: 'night_owl',
    title: 'Night Owl',
    description: 'Win between 11 PM and midnight Eastern',
    icon: '🦉',
    flavorText: 'Burning the midnight oil!',
  },
  weekend_warrior: {
    id: 'weekend_warrior',
    title: 'Weekend Warrior',
    description: 'Win on a Saturday and a Sunday, even on different weekends',
    icon: '🎉',
    flavorText: 'Weekend dedication!',
  },

  // === HARD MODE ACHIEVEMENTS ===
  hard_mode_hero: {
    id: 'hard_mode_hero',
    title: 'Hard Mode Hero',
    description: 'Win a puzzle in Hard Mode',
    icon: '🦸',
    flavorText: 'No wrong turns!',
  },
  hard_mode_streak_3: {
    id: 'hard_mode_streak_3',
    title: 'Hard Mode Streak',
    description: 'Win 3 consecutive puzzles, all in Hard mode',
    icon: '💪',
    flavorText: 'Tough and consistent!',
  },
  hard_mode_streak_7: {
    id: 'hard_mode_streak_7',
    title: 'Hard Mode Master',
    description: 'Win 7 consecutive puzzles, all in Hard mode',
    icon: '🏋️',
    flavorText: 'Week of intensity!',
  },
  hard_mode_perfect: {
    id: 'hard_mode_perfect',
    title: 'Hard Mode Diamond',
    description: 'Earn a Diamond in Hard mode',
    icon: '💠',
    flavorText: 'Flawless under pressure!',
  },
  hard_mode_both: {
    id: 'hard_mode_both',
    title: 'Hard Mode Double',
    description: 'Win the daily and bonus in Hard Mode on the same day',
    icon: '🎖️',
    flavorText: 'Maximum challenge conquered!',
  },

  // === SPECIAL WORD ACHIEVEMENTS ===
  vowel_master: {
    id: 'vowel_master',
    title: 'Vowel Master',
    description: 'Win after inserting at least three vowels',
    icon: '🔤',
    flavorText: 'AEIOU expert!',
  },
  consonant_king: {
    id: 'consonant_king',
    title: 'Consonant King',
    description: 'Win after inserting at least four consonants',
    icon: '👑',
    flavorText: 'BCDFG master!',
  },
  position_specialist: {
    id: 'position_specialist',
    title: 'Position Specialist',
    description: 'Win 5 puzzles changing only the same position',
    icon: '📍',
    flavorText: 'Creature of habit!',
  },

  // === COMEBACK & CHALLENGE ACHIEVEMENTS ===
  recovery_expert: {
    id: 'recovery_expert',
    title: 'Recovery Expert',
    description: 'Win with a step in your chain that made the route longer',
    icon: '🔙',
    flavorText: 'Found your way back!',
  },
  clutch_player: {
    id: 'clutch_player',
    title: 'Clutch Player',
    description: 'Win 3 puzzles on the last move',
    icon: '🎰',
    flavorText: 'Living on the edge!',
  },
  
  // === EXPLORATION ACHIEVEMENTS ===
  explorer: {
    id: 'explorer',
    title: 'Explorer',
    description: 'Play 20 different words across winning chains',
    icon: '🗺️',
    flavorText: 'Building vocabulary!',
  },
  word_collector: {
    id: 'word_collector',
    title: 'Word Collector',
    description: 'Play 50 different words across winning chains',
    icon: '📚',
    flavorText: 'Quite the collection!',
  },
  lexicon_master: {
    id: 'lexicon_master',
    title: 'Lexicon Master',
    description: 'Play 100 different words across winning chains',
    icon: '📖',
    flavorText: 'Walking dictionary!',
  },

  // === FUN ACHIEVEMENTS ===
  palindrome_path: {
    id: 'palindrome_path',
    title: 'Palindrome Path',
    description: 'Play a word that reads the same backward in a winning chain',
    icon: '🔁',
    flavorText: 'Same forwards and backwards!',
  },
  lucky_seven: {
    id: 'lucky_seven',
    title: 'Lucky Seven',
    description: 'Win a puzzle in exactly 7 moves',
    icon: '🍀',
    flavorText: 'The magic number!',
  },
  triple_threat: {
    id: 'triple_threat',
    title: 'Triple Threat',
    description: 'Win 3 puzzles in a single day (including practice)',
    icon: '3️⃣',
    flavorText: 'Three times the charm!',
  },
};

export interface ChainAchievementContext {
  won: boolean;
  movesUsed: number;
  minDistance: number;
  maxMoves: number;
  hardMode: boolean;
  currentStreak: number;
  totalWins: number;
  wordLength: 4 | 5;
  wonBothToday: boolean;
  unassisted?: boolean;
  bothUnderPar?: boolean;
  bothHard?: boolean;
  timeElapsedSeconds: number;
  hadWorseMove?: boolean;
  // Extended tracking
  totalUnderPar?: number;
  totalSpeedSolves?: number;
  hardModeStreak?: number;
  perfectSolves4L?: number;
  perfectSolves5L?: number;
  clutchWins?: number;
  uniqueWordsUsed?: number;
  hourOfDay?: number;
  wonOnSaturday?: boolean;
  wonOnSunday?: boolean;
  usedDoubleSwap?: boolean;
  usedPalindrome?: boolean;
  vowelsAdded?: number;
  consonantsAdded?: number;
}

type Counters = Pick<ChainAchievementContext, "totalWins" | "currentStreak" | "totalUnderPar" |
  "totalSpeedSolves" | "hardModeStreak" | "clutchWins" | "uniqueWordsUsed">;

type Goal = [keyof Counters, number, string];

// Award checks, collection progress bars and recovery use the same thresholds.
export const chainGoals: Record<string, Goal> = {
  first_win: ["totalWins", 1, "win"],
  ten_wins: ["totalWins", 10, "wins"],
  twenty_five_wins: ["totalWins", 25, "wins"],
  fifty_wins: ["totalWins", 50, "wins"],
  centurion: ["totalWins", 100, "wins"],
  double_centurion: ["totalWins", 200, "wins"],
  five_hundred_club: ["totalWins", 500, "wins"],
  streak_starter: ["currentStreak", 3, "days"],
  week_warrior: ["currentStreak", 7, "days"],
  fortnight_fighter: ["currentStreak", 14, "days"],
  daily_devotee: ["currentStreak", 30, "days"],
  streak_guardian: ["currentStreak", 60, "days"],
  streak_legend: ["currentStreak", 100, "days"],
  three_under_par: ["totalUnderPar", 3, "solves"],
  ten_under_par: ["totalUnderPar", 10, "solves"],
  consistent_speed: ["totalSpeedSolves", 5, "fast solves"],
  hard_mode_streak_3: ["hardModeStreak", 3, "wins in a row"],
  hard_mode_streak_7: ["hardModeStreak", 7, "wins in a row"],
  clutch_player: ["clutchWins", 3, "last-move wins"],
  explorer: ["uniqueWordsUsed", 20, "words"],
  word_collector: ["uniqueWordsUsed", 50, "words"],
  lexicon_master: ["uniqueWordsUsed", 100, "words"],
};

export function milestoneAwards(counts: Counters) {
  return Object.entries(chainGoals).filter(([, [field, target]]) =>
    (counts[field] ?? 0) >= target).map(([id]) => id);
}

export function wordTraits(moves: { from: string; to: string }[]) {
  const steps = moves.map(m => [...m.to].filter((c, i) => c !== m.from[i]));
  const changes = steps.flat();
  const vowelsAdded = changes.filter(c => "AEIOU".includes(c)).length;
  return {
    usedDoubleSwap: steps.some((letters, i) => i >= 3 && letters.length === 2),
    usedPalindrome: moves.some(m => [...m.to].reverse().join("") === m.to),
    vowelsAdded, consonantsAdded: changes.length - vowelsAdded,
  };
}

// The shelf, the final move and recovery all use the same daily evidence.
// Validate the surviving path. Undoing a swap removes it from the solution.
export function savedWin(state: GameState | null): state is GameState {
  if (!state || state.completed !== true || state.won !== true || !validDay(state.date) ||
      !state.moves.length || (state.maxMoves && state.moves.length > state.maxMoves)) return false;
  const used = new Set([state.moves[0]?.from]);
  let spent = false;
  return state.moves.every((m, i) => {
    if (typeof m?.from !== "string" || typeof m.to !== "string" || used.has(m.to) ||
        m.from.length !== state.wordLength || m.to.length !== state.wordLength ||
        (i && m.from !== state.moves[i - 1].to)) return false;
    used.add(m.to);
    const edits = [...m.to].filter((c, j) => c !== m.from[j]).length;
    if (edits === 1) return true;
    if (edits !== 2 || spent || i < 3 || state.wordLength !== 5) return false;
    spent = true;
    return true;
  }) && (!state.goal || state.moves[state.moves.length - 1].to === state.goal);
}

export function chainFinish(state: GameState, other: GameState | null) {
  const both = state.won && state.completed && savedWin(other) && other.date === state.date &&
    other.wordLength !== state.wordLength;
  const target = (s: GameState) => Number.isInteger(s.baseline) && s.baseline > 0 ? s.baseline : -Infinity;
  const worst = both ? Math.max(state.moves.length - target(state), other.moves.length - target(other)) : Infinity;
  const stamp = state.moves[state.moves.length - 1]?.timestamp;
  const end = typeof stamp === "string" ? Date.parse(stamp) : NaN;
  const duration = elapsedMs(state.startTime, end);
  return {
    wordLength: state.wordLength === 4 ? 4 as const : 5 as const,
    won: state.won, movesUsed: state.moves.length, minDistance: target(state),
    hardMode: state.hard === true, unassisted: state.hintsUsed === 0 && !state.revealsUsed,
    maxMoves: Number.isInteger(state.maxMoves) && state.maxMoves > 0 ? state.maxMoves : Infinity,
    hadWorseMove: state.hadWorseMove,
    timeElapsedSeconds: duration === undefined ? Infinity : duration / 1000,
    hourOfDay: duration === undefined ? undefined : easternHour(end),
    wonBothToday: both, bothHard: both && state.hard === true && other.hard === true,
    bothUnderPar: worst <= 1, perfectSolves4L: Number(worst <= 0), perfectSolves5L: Number(worst <= 0),
    ...wordTraits(state.moves),
  };
}

export const checkChainAchievements = (context: ChainAchievementContext): string[] => {
  if (!context.won) return [];
  const earned = milestoneAwards(context);

  // Track first win per word length independently (not tied to overall totalWins)
  if (context.wordLength === 4) {
    earned.push('first_4l_win');
  }

  if (context.wordLength === 5) {
    earned.push('first_5l_win');
    if (context.usedDoubleSwap) earned.push('double_swap');
  }

  // === PERFORMANCE ===
  if (context.unassisted) earned.push('unassisted');
  const par = context.minDistance + 2;
  if (context.movesUsed < par) {
    earned.push('par_buster');
  }

  if (context.movesUsed <= context.minDistance) {
    earned.push('perfect_solve');
  }

  if (context.hadWorseMove === false) {
    earned.push('no_detours');
  }

  if (context.movesUsed > context.maxMoves * 0.75) {
    earned.push('comeback_kid');
  }

  if (context.movesUsed === context.maxMoves) {
    earned.push('close_call');
  }

  const seconds = context.timeElapsedSeconds;
  if (Number.isFinite(seconds) && seconds >= 0) {
    if (seconds < 60) earned.push("speed_solver");
    if (seconds < 30) earned.push("blitz_solver");
    if (seconds < 15) earned.push("instant_win");
  }

  if (context.wonBothToday) {
    earned.push("both_lengths");
    if (context.bothUnderPar) earned.push("daily_sweep");
    if (context.hardMode && context.bothHard) earned.push("hard_mode_both");
    if (context.perfectSolves4L > 0 && context.perfectSolves5L > 0) earned.push("double_perfect");
  }

  if (context.hourOfDay >= 0 && context.hourOfDay < 8) earned.push("morning_person");
  if (context.hourOfDay === 23) earned.push("night_owl");

  // Weekend warrior — must have won on both Saturday AND Sunday
  if (context.wonOnSaturday && context.wonOnSunday) {
    earned.push('weekend_warrior');
  }

  // === HARD MODE ===
  if (context.hardMode) {
    earned.push('hard_mode_hero');
  }

  if (context.hardMode && context.movesUsed <= context.minDistance) {
    earned.push('hard_mode_perfect');
  }

  // === SPECIAL WORDS ===
  if ((context.vowelsAdded ?? 0) >= 3) {
    earned.push('vowel_master');
  }

  if ((context.consonantsAdded ?? 0) >= 4) {
    earned.push('consonant_king');
  }

  if (context.usedPalindrome) {
    earned.push('palindrome_path');
  }

  // === FUN ===
  if (context.movesUsed === 7) {
    earned.push('lucky_seven');
  }

  if (context.hadWorseMove) {
    earned.push('recovery_expert');
  }

  return earned;
};

export const saveChainAchievements = (ids: string[], day: string | null = null): void => {
  credit("chain", CHAIN_ACHIEVEMENTS, ids, day);
};

export const getChainAchievements = (): string[] =>
  Object.keys(readBook("chain", CHAIN_ACHIEVEMENTS));

export const getNewChainAchievements = (
  earned: string[],
  alreadyUnlocked: string[]
): string[] => {
  return [...new Set(earned)].filter(id => Object.prototype.hasOwnProperty.call(CHAIN_ACHIEVEMENTS, id) && !alreadyUnlocked.includes(id));
};
