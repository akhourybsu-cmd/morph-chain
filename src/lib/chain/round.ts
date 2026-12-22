import {
  calculateDistance, distancesTo, isOneLetterDifferent, isTwoLettersDifferent,
  isValidWord, neighbors, type ChainPuzzle, VALID_WORDS_5,
} from "../gameLogic";
import type { GameState } from "../storage";

export type ChainRound = GameState & {
  hard: boolean;
  startTime: number;
  hintsUsed: number;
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
  return { ...round, moves, won, completed: won || moves.length === puzzle.maxMoves, hintedAt: undefined };
}

export function openChain(puzzle: ChainPuzzle, hard: boolean, saved?: GameState | null, now = Date.now()): ChainRound {
  const fresh: ChainRound = {
    hard, date: puzzle.date, wordLength: puzzle.wordLength, goal: puzzle.goalWord, puzzleIndex: puzzle.puzzleIndex,
    moves: [], hintsUsed: 0, startTime: now, completed: false, won: false,
  };
  if (!saved || saved.date !== puzzle.date || saved.wordLength !== puzzle.wordLength ||
      (saved.goal && saved.goal !== puzzle.goalWord) || !Array.isArray(saved.moves)) return fresh;
  // Replay legal moves instead of trusting cached power-ups and result flags.
  let restored = { ...fresh, hard: saved.hard ?? false };
  for (const move of saved.moves) {
    if (move?.from !== currentWord(puzzle, restored) || typeof move.to !== "string") return fresh;
    const next = advanceChain(puzzle, restored, move.to, move.timestamp);
    if (!next) return fresh;
    restored = next;
  }
  return {
    ...restored, startTime: saved.startTime ?? now, hintsUsed: saved.hintsUsed ?? 0,
    hintedAt: saved.hintedAt, awards: saved.awards,
  };
}

// Search from the goal, excluding the entire played chain. Prefer a familiar
// shortest route. An earned double swap can also escape a single-swap trap.
export function nextHint(puzzle: ChainPuzzle, round: ChainRound) {
  if (round.completed) return null;
  const current = currentWord(puzzle, round);
  const remaining = puzzle.maxMoves - round.moves.length;
  const blocked = new Set([puzzle.startWord, ...round.moves.map(m => m.to)]);
  const bound = round.hard ? Math.min(remaining, calculateDistance(current, round.goal)) : remaining;
  const single = neighbors(current);
  const doubles = swapState(round).ready
    ? Array.from(VALID_WORDS_5).filter(w => isTwoLettersDifferent(current, w))
    : [];
  let best: string | null = null;
  let distance = bound;
  for (const common of [true, false]) {
    const map = distancesTo(round.goal, blocked, common);
    for (const word of [...single, ...doubles]) {
      const d = map.get(word);
      if (d !== undefined && d < distance && !chainError(puzzle, round, word)) {
        // Hard mode requires every remaining step to strictly reduce distance.
        if (round.hard && d !== calculateDistance(word, round.goal)) continue;
        distance = d;
        best = word;
      }
    }
  }
  return best;
}

export function undoChain(round: ChainRound): ChainRound {
  if (round.completed || !round.moves.length) return round;
  return { ...round, moves: round.moves.slice(0, -1), hintedAt: undefined };
}
