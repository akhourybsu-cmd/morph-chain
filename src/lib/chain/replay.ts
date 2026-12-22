import { CURATED_WORDS_4, distancesTo, neighbors, type ChainPuzzle } from "../gameLogic";
import type { GameState } from "../storage";

export type ReplayGoal = "finish" | "shorten" | "unassisted" | "alternate";

// Only offer another Diamond when we can prove a different route using
// familiar words. A descending four-letter path cannot revisit a past word.
function hasAlternate(puzzle: ChainPuzzle, daily: GameState) {
  if (puzzle.wordLength !== 4 || daily.moves.length !== puzzle.minDistance) return false;
  const distances = distancesTo(puzzle.goalWord, new Set(), true);
  return daily.moves.some(({ from, to }, index) => neighbors(from).some(word =>
    word !== to && CURATED_WORDS_4.has(word) && distances.get(word) === puzzle.minDistance - index - 1));
}

export function replayGoal(puzzle: ChainPuzzle, daily: GameState | null, best: number): ReplayGoal | null {
  if (!daily?.completed || daily.date !== puzzle.date || daily.goal !== puzzle.goalWord) return null;
  if (!daily.won) return "finish";
  if (daily.moves.length > best) return "shorten";
  if (daily.hintsUsed || daily.revealsUsed) return "unassisted";
  return hasAlternate(puzzle, daily) ? "alternate" : null;
}

export function replayPrompt(target: ReplayGoal, daily: GameState) {
  switch (target) {
    case "finish": return "Reach the goal this time.";
    case "shorten": return "Beat your " + daily.moves.length + "-move solve.";
    case "unassisted": return "Try it without a nudge.";
    case "alternate": return "Find a different " + daily.moves.length + "-move route.";
  }
}

export function compareReplay(target: ReplayGoal, daily: GameState, result: GameState) {
  if (!result.won) return null;
  switch (target) {
    case "finish": return "You found a way through!";
    case "shorten": {
      const saved = daily.moves.length - result.moves.length;
      return saved > 0 ? saved + (saved === 1 ? " move saved!" : " moves saved!") : "Your daily solve took " + daily.moves.length + " moves.";
    }
    case "unassisted": return !result.hintsUsed && !result.revealsUsed ? "Solved without help!" : "Try again without a nudge.";
    case "alternate": {
      if (result.moves.length !== daily.moves.length) return "Aim for " + daily.moves.length + " moves.";
      return result.moves.some((m, i) => m.to !== daily.moves[i].to)
        ? "A second Diamond route!" : "Same route as your daily solve.";
    }
  }
}
