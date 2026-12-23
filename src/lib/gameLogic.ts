import { getDailySequenceNumber, getEasternDateString } from "./dateUtils";
import { formatInTimeZone } from "date-fns-tz";
import type { TileState } from "@/components/HintTile";
import { CURATED_4L_WORDS, CURATED_5L_WORDS } from "./curatedDictionary";
import { getExpanded4LDictionary } from "./chainDictionary4L";
import { getExpanded5LDictionary } from "./chainDictionary5L";
import future4 from "./chain/calendar4.txt?raw";
import future5 from "./chain/calendar5.txt?raw";
import { CURATED_4L_PUZZLES } from "./curatedPuzzles4L";
import { CURATED_5L_PUZZLES } from "./curatedPuzzles5L";

// Both use expanded wordlists for move validation
// but curated words are used for puzzle generation (start/goal)
const cachedWords4 = getExpanded4LDictionary();
const cachedWords5 = getExpanded5LDictionary();

// Curated words are used for puzzle generation only
export const CURATED_WORDS_4 = CURATED_4L_WORDS;
export const CURATED_WORDS_5 = CURATED_5L_WORDS;


// Export word sets for validation
export const VALID_WORDS_4 = cachedWords4;
export const VALID_WORDS_5 = cachedWords5;

export interface Puzzle {
  date: string;
  startWord: string;
  goalWord: string;
  wordLength: number;
  maxMoves: number;
  minDistance: number;
  puzzleIndex?: number;
}

export const LAUNCH_DAY = "2025-10-06";
export type ChainLength = 4 | 5;
export type ChainPuzzle = Puzzle & { wordLength: ChainLength; puzzleIndex: number };

const pool = (length: ChainLength) => length === 4 ? CURATED_4L_PUZZLES : CURATED_5L_PUZZLES;

// Preserve the first 444 daily IDs, including the 44 days that had already
// wrapped. From Dec 24, 2026, play the new edition before reusing the original.
export const NEXT_EDITION = 444;
const edition = { 4: future4.trim().split(/\s+/), 5: future5.trim().split(/\s+/) };
const size = (n: ChainLength) => pool(n).length + edition[n].length;
function slot(n: ChainLength, i: number) {
  return i < NEXT_EDITION ? i % pool(n).length : (pool(n).length + i - NEXT_EDITION) % size(n);
}

function pairFor(n: ChainLength, i: number) {
  const position = slot(n, i);
  if (position < pool(n).length) return pool(n)[position];
  const row = edition[n][position - pool(n).length];
  return { start: row.slice(0, n), goal: row.slice(n, 2*n), minDist: Number(row[2*n]) };
}

export function puzzleForDay(wordLength: ChainLength, date: string, index = getDailySequenceNumber(LAUNCH_DAY, date) - 1): ChainPuzzle {
  const pair = pairFor(wordLength, index);
  const minDistance = pair.minDist ?? calculateDistance(pair.start, pair.goal);
  return {
    date, wordLength, startWord: pair.start, goalWord: pair.goal, minDistance,
    maxMoves: Math.max(10, minDistance + 4), puzzleIndex: index,
  };
}

export const getDailyPuzzle = (length: ChainLength = 4) => puzzleForDay(length, getEasternDateString());

export function getPracticePuzzle(length: ChainLength, excludeIndex?: number, today = getEasternDateString()) {
  const daily = puzzleForDay(length, today);
  const avoid = [slot(length, daily.puzzleIndex)];
  if (excludeIndex !== undefined && slot(length, excludeIndex) !== avoid[0]) avoid.push(slot(length, excludeIndex));
  let position = Math.floor(Math.random() * (size(length) - avoid.length));
  for (const excluded of avoid.sort((a,b) => a-b)) if (position >= excluded) position++;
  const index = position < pool(length).length ? position : position - pool(length).length + NEXT_EDITION;
  return puzzleForDay(length, today, index);
}

export const isValidWord = (word: string, wordLength: number = 4): boolean => {
  const upperWord = word.toUpperCase();
  if (wordLength === 4) return VALID_WORDS_4.has(upperWord);
  if (wordLength === 5) return VALID_WORDS_5.has(upperWord);
  return false;
};

export const isOneLetterDifferent = (word1: string, word2: string): boolean => {
  if (word1.length !== word2.length) return false;
  
  let differences = 0;
  for (let i = 0; i < word1.length; i++) {
    if (word1[i] !== word2[i]) differences++;
  }
  
  return differences === 1;
};

export const isTwoLettersDifferent = (word1: string, word2: string): boolean => {
  if (word1.length !== word2.length) return false;
  
  let differences = 0;
  for (let i = 0; i < word1.length; i++) {
    if (word1[i] !== word2[i]) differences++;
  }
  
  return differences === 2;
};

/**
 * Wordle-style per-letter hints with correct multi-letter handling.
 *
 * Two-pass algorithm:
 *  Pass 1 — mark exact matches ("match"), count remaining unmatched goal letters.
 *  Pass 2 — for non-matched positions, mark "present" only while unused goal
 *            copies remain; extras get "miss".
 *
 * Fixes the double-letter bug where e.g. goal=KEEP, attempt=KEEK would
 * incorrectly mark the trailing K as "present" (the K is already matched at [0]).
 */
export const getHints = (attempt: string, goal: string): TileState[] => {
  const hints = new Array<TileState>(attempt.length).fill("miss");
  const unusedGoalLetters = new Map<string, number>();

  // Pass 1: exact matches
  for (let i = 0; i < attempt.length; i++) {
    if (attempt[i] === goal[i]) {
      hints[i] = "match";
    } else {
      unusedGoalLetters.set(goal[i], (unusedGoalLetters.get(goal[i]) ?? 0) + 1);
    }
  }

  // Pass 2: present (non-exact) matches, consume available goal copies
  for (let i = 0; i < attempt.length; i++) {
    if (hints[i] === "match") continue;
    const available = unusedGoalLetters.get(attempt[i]) ?? 0;
    if (available > 0) {
      hints[i] = "present";
      unusedGoalLetters.set(attempt[i], available - 1);
    }
  }

  return hints;
};

// Index neighbors once per word length. Each wildcard bucket is a clique of
// valid one-letter changes, shared by the hint search and distance meter.
const graphs = new Map<number, Map<string, string[]>>();

export function neighbors(word: string): string[] {
  let graph = graphs.get(word.length);
  if (!graph) {
    const words = word.length === 4 ? VALID_WORDS_4 : VALID_WORDS_5;
    const groups = new Map<string, string[]>();
    graph = new Map();
    for (const w of words) {
      const adjacent: string[] = [];
      graph.set(w, adjacent);
      for (let i = 0; i < w.length; i++) {
        const key = w.slice(0, i) + "*" + w.slice(i + 1);
        const group = groups.get(key) ?? [];
        for (const other of group) {
          adjacent.push(other);
          graph.get(other)!.push(w);
        }
        group.push(w);
        groups.set(key, group);
      }
    }
    graphs.set(word.length, graph);
  }
  return graph.get(word) ?? [];
}

const distanceCache = new Map<string, Map<string, number>>();

export function distancesTo(goal: string, blocked = new Set<string>(), commonOnly = false) {
  const cacheable = !blocked.size && !commonOnly;
  if (cacheable && distanceCache.has(goal)) return distanceCache.get(goal)!;
  const common = goal.length === 4 ? CURATED_WORDS_4 : CURATED_WORDS_5;
  const distances = new Map([[goal, 0]]);
  const queue = [goal];
  for (let i = 0; i < queue.length; i++) {
    const w = queue[i];
    const next = distances.get(w)! + 1;
    for (const v of neighbors(w)) {
      if (distances.has(v) || blocked.has(v) || (commonOnly && !common.has(v))) continue;
      distances.set(v, next);
      queue.push(v);
    }
  }
  if (cacheable) {
    if (distanceCache.size >= 4) distanceCache.delete(distanceCache.keys().next().value);
    distanceCache.set(goal, distances);
  }
  return distances;
}

export const calculateDistance = (word: string, goal: string) => distancesTo(goal).get(word) ?? Infinity;

export const hasValidNextMove = (
  word: string, 
  usedWords: Set<string>, 
  wordLength: number,
  allowTwoLetters: boolean = false
): boolean => {
  const wordSet = wordLength === 4 ? VALID_WORDS_4 : VALID_WORDS_5;
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  
  // Check one-letter changes
  for (let i = 0; i < word.length; i++) {
    for (const letter of letters) {
      if (letter === word[i]) continue;
      const newWord = word.substring(0, i) + letter + word.substring(i + 1);
      if (wordSet.has(newWord) && !usedWords.has(newWord)) {
        return true;
      }
    }
  }
  
  // Check two-letter changes if allowed (not used in Core spec)
  if (allowTwoLetters) {
    for (let i = 0; i < word.length; i++) {
      for (let j = i + 1; j < word.length; j++) {
        for (const letter1 of letters) {
          if (letter1 === word[i]) continue;
          for (const letter2 of letters) {
            if (letter2 === word[j]) continue;
            const newWord = 
              word.substring(0, i) + 
              letter1 + 
              word.substring(i + 1, j) + 
              letter2 + 
              word.substring(j + 1);
            if (wordSet.has(newWord) && !usedWords.has(newWord)) {
              return true;
            }
          }
        }
      }
    }
  }
  
  return false;
};

/** Per-move direction flags passed from the live game state into share text. */
export interface ShareMoveFlag {
  closerToGoal: boolean;
  isComplete: boolean;
  isWorse: boolean;
}

/**
 * Direction indicator for one move in the share text.
 * Prefers the stored BFS-based game flags when supplied; falls back to a
 * hint match-count heuristic so old call-sites without flags still work.
 */
const getDirectionIndicator = (
  flag: ShareMoveFlag | undefined,
  currentHints: TileState[],
  prevHints: TileState[] | null,
  isWin: boolean
): string => {
  if (isWin) return "✓";

  if (flag) {
    if (flag.isComplete) return "✓";
    if (flag.closerToGoal) return "↑";
    if (flag.isWorse) return "↓";
    return "↔";
  }

  // Fallback: hint match-count delta (used when moveFlags not provided)
  const currentMatches = currentHints.filter(h => h === "match").length;
  const prevMatches = prevHints ? prevHints.filter(h => h === "match").length : 0;
  if (currentMatches > prevMatches) return "↑";
  if (currentMatches < prevMatches) return "↓";
  return "↔";
};

export const generateShareText = (
  date: string,
  movesUsed: number,
  won: boolean,
  wordLength: number,
  moveHints: TileState[][],
  maxMoves: number,
  puzzleIndex: number,
  minDistance?: number,
  streak?: number,
  moveFlags?: ShareMoveFlag[]
): string => {
  const emojiMap: Record<TileState, string> = {
    match: "🟩",
    present: "🟧",
    miss: "⬛",
  };

  // Format date as "October 6, 2025" in NY timezone
  const timezone = "America/New_York";
  const formattedDate = formatInTimeZone(new Date(`${date}T12:00:00Z`), timezone, 'MMMM d, yyyy');

  // Header line per spec
  const header = `Morph Chain #${puzzleIndex + 1} – ${formattedDate} (${wordLength}-letter)`;

  // Build per-move lines with hints and direction indicators
  const moveLines: string[] = [];

  for (let i = 0; i < moveHints.length; i++) {
    const hints = moveHints[i];
    const prevHints = i > 0 ? moveHints[i - 1] : null;
    const isWin = i === moveHints.length - 1 && won;

    const hintEmojis = hints.map(h => emojiMap[h]).join("");
    const direction = getDirectionIndicator(moveFlags?.[i], hints, prevHints, isWin);

    moveLines.push(`${hintEmojis} ${direction}`);
  }
  
  // Par calculation
  const par = minDistance !== undefined ? minDistance + 2 : null;
  const parText = par !== null ? ` (Par: ${par})` : '';
  
  // Performance badge
  let badge = '';
  if (won && minDistance !== undefined) {
    if (movesUsed <= minDistance) badge = ' 💎';
    else if (movesUsed < minDistance + 2) badge = ' ⭐';
  }
  
  // Final result line
  const resultLine = won 
    ? `Solved in ${movesUsed}${parText}${badge}` 
    : `Failed - ${movesUsed}/${maxMoves} moves`;
  
  // Streak info
  const streakLine = streak && streak >= 3 ? `🔥 ${streak} day streak!` : '';
  
  const lines = [
    header,
    'START → GOAL',
    ...moveLines,
    resultLine,
    streakLine,
    'morphchaingame.com'
  ].filter(Boolean);
  
  return lines.join('\n');
};
