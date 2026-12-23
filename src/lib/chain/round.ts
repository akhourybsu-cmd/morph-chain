import {
  calculateDistance, isOneLetterDifferent, isTwoLettersDifferent, isValidWord, type ChainPuzzle,
} from "../gameLogic";
import { chainRoute, diamondTarget } from "./route";
import type { GameState } from "../storage";

export type ChainRound = GameState & {
  hard: boolean;
  startTime: number;
  baseline: number;
  hintsUsed: number;
  revealsUsed: number;
  goal: string;
};

export function currentWord(puzzle: ChainPuzzle, round: ChainRound) {
  return round.moves[round.moves.length - 1]?.to ?? puzzle.startWord;
}

export function swapState(round: ChainRound) {
  const spent = round.moves.some(m => isTwoLettersDifferent(m.from, m.to));
  return { spent, ready: round.wordLength === 5 && !spent && round.moves.length >= 3 };
}

export function chainError(puzzle: ChainPuzzle, round: ChainRound, word: string) {
  if (round.completed || round.moves.length >= puzzle.maxMoves) return "Round complete.";
  if (word.length !== puzzle.wordLength) return "Enter " + puzzle.wordLength + " letters.";
  const current = currentWord(puzzle, round);
  if (word === puzzle.startWord || round.moves.some(m => m.to === word)) return "Already in your chain.";
  const { ready } = swapState(round);
  if (!isOneLetterDifferent(current, word) && !(ready && isTwoLettersDifferent(current, word))) {
    return ready ? "Change one or two letters." : "Change exactly one letter.";
  }
  if (!isValidWord(word, puzzle.wordLength)) return "That word isn’t in the dictionary.";
  if (round.hard && !(calculateDistance(word, round.goal) < calculateDistance(current, round.goal))) {
    return "Hard mode needs a shorter route to the goal.";
  }
  return null;
}

export function advanceChain(puzzle: ChainPuzzle, round: ChainRound, to: string, timestamp = new Date().toISOString()): ChainRound | null {
  if (chainError(puzzle, round, to)) return null;
  const from = currentWord(puzzle, round);
  const moves = [...round.moves, { from, to, timestamp }];
  const won = to === puzzle.goalWord;
  return { ...round, modeLocked: true, moves, won, completed: won || moves.length === puzzle.maxMoves, hintedAt: undefined, revealedAt: undefined };
}

export function openChain(puzzle: ChainPuzzle, hard: boolean, saved?: GameState | null, now = Date.now()): ChainRound {
  const fresh: ChainRound = {
    hard, date: puzzle.date, wordLength: puzzle.wordLength, goal: puzzle.goalWord, puzzleIndex: puzzle.puzzleIndex,
    baseline: diamondTarget(puzzle, hard), moves: [], hintsUsed: 0, revealsUsed: 0, startTime: now, completed: false, won: false,
  };
  if (!saved || saved.date !== puzzle.date || saved.wordLength !== puzzle.wordLength ||
      (saved.goal && saved.goal !== puzzle.goalWord) || !Array.isArray(saved.moves)) return fresh;
  // Replay legal moves instead of trusting cached power-ups and result flags.
  let restored = { ...fresh, hard: saved.hard === true };
  for (const move of saved.moves) {
    if (move?.from !== currentWord(puzzle, restored) || typeof move.to !== "string") return fresh;
    const next = advanceChain(puzzle, restored, move.to, move.timestamp);
    if (!next) return fresh;
    restored = next;
  }
  const legacyHints = saved.revealsUsed === undefined;
  return {
    ...restored, modeLocked: !!restored.moves.length || !!saved.hintsUsed || saved.modeLocked === true,
    startTime: saved.startTime ?? now, clockStarted: saved.clockStarted,
    // Preserve past awards and credit the full-word hints from earlier rounds.
    baseline: restored.completed && saved.baseline ? saved.baseline : diamondTarget(puzzle, restored.hard),
    hintsUsed: saved.hintsUsed ?? 0, revealsUsed: saved.revealsUsed ?? saved.hintsUsed ?? 0,
    hintedAt: saved.hintedAt, revealedAt: legacyHints ? saved.hintedAt : saved.revealedAt, awards: saved.awards,
  };
}

export const NUDGES = 3;

export function nextHint(puzzle: ChainPuzzle, round: ChainRound) {
  if (round.completed) return null;
  return chainRoute(puzzle, [puzzle.startWord, ...round.moves.map(m => m.to)], round.hard)?.[0] ?? null;
}

// A reveal is the second stage of the same nudge, even on the last allowance.
export function askForHelp(puzzle: ChainPuzzle, round: ChainRound, practice: boolean): ChainRound {
  const word = currentWord(puzzle, round);
  if (round.revealedAt === word || !nextHint(puzzle, round)) return round;
  if (round.hintedAt === word) {
    return { ...round, revealedAt: word, revealsUsed: round.revealsUsed + 1 };
  }
  if (!practice && round.hintsUsed >= NUDGES) return round;
  return { ...round, modeLocked: true, hintedAt: word, hintsUsed: round.hintsUsed + 1 };
}

export function undoChain(round: ChainRound): ChainRound {
  if (round.completed || !round.moves.length) return round;
  return { ...round, moves: round.moves.slice(0, -1), hintedAt: undefined, revealedAt: undefined };
}
