import {
  CURATED_WORDS_4, CURATED_WORDS_5, distancesTo, isTwoLettersDifferent,
  neighbors, type ChainPuzzle,
} from "../gameLogic";

type Route = readonly string[] | null;
const recent = new Map<string, Route>();

/** Remaining legal words, excluding the current word. null means the move limit is too short. */
export function chainRoute(puzzle: ChainPuzzle, chain: string[], hard: boolean): Route {
  const { goalWord: goal, maxMoves, wordLength } = puzzle;
  const current = chain[chain.length - 1];
  if (current === goal) return [];
  const moves = chain.length - 1;
  const remaining = maxMoves - moves;
  if (remaining < 1) return null;
  const key = [goal, maxMoves, hard, ...chain].join("/");
  if (recent.has(key)) return recent.get(key)!;

  const spent = wordLength === 4 || chain.some((word, i) => i > 0 && isTwoLettersDifferent(word, chain[i - 1]));
  const common = wordLength === 4 ? CURATED_WORDS_4 : CURATED_WORDS_5;
  const hardDistances = hard ? distancesTo(goal) : null;
  const used = new Set(chain);
  // A reverse BFS supplies a lower bound for the single-letter tail, including
  // after a future Double Swap. Do not exclude the current word from this map.
  const single = distancesTo(goal, new Set(chain.slice(0, -1)));
  const distance = (word: string) => single.get(word) ?? Infinity;
  const path: string[] = [];

  function search(word: string, budget: number, swapSpent: boolean, familiar: boolean): boolean {
    if (word === goal) return true;
    if (!budget) return false;
    const ordinary = distance(word);
    const canEarn = !swapSpent && moves + path.length + budget >= 4;
    if (ordinary > budget && !canEarn) return false;
    let differences = 0;
    for (let i = 0; i < wordLength; i++) differences += Number(word[i] !== goal[i]);
    if (differences > budget + Number(canEarn)) return false;

    function tryStep(next: string, spend: boolean) {
      if (used.has(next) || (familiar && !common.has(next))) return false;
      if (hardDistances && !(hardDistances.get(next)! < hardDistances.get(word)!)) return false;
      used.add(next);
      path.push(next);
      if (search(next, budget - 1, swapSpent || spend, familiar)) return true;
      path.pop();
      used.delete(next);
      return false;
    }

    const charged = !swapSpent && moves + path.length >= 3;
    function tryDouble() {
      // BFS insertion order lets us stop at the first word too far away.
      for (const [next, steps] of single) {
        if (steps >= budget) break;
        if (isTwoLettersDifferent(word, next) && tryStep(next, true)) return true;
      }
      return false;
    }

    if (charged && ordinary > budget && tryDouble()) return true;
    for (const next of neighbors(word)) {
      if (swapSpent && distance(next) >= budget) continue;
      if (tryStep(next, false)) return true;
    }
    return charged && ordinary <= budget && tryDouble();
  }

  // First try common words at each length. A less familiar but shorter route
  // still sets the Diamond target. Never pad the chain by revisiting a word.
  const first = spent ? distance(current) : 1;
  let result: Route = null;
  for (let budget = first; budget <= remaining; budget++) {
    if (search(current, budget, spent, true) || search(current, budget, spent, false)) {
      result = path;
      break;
    }
  }
  if (recent.size >= 128) recent.delete(recent.keys().next().value!);
  recent.set(key, result);
  return result;
}

export function diamondTarget(puzzle: ChainPuzzle, hard: boolean) {
  return chainRoute(puzzle, [puzzle.startWord], hard)?.length ?? puzzle.minDistance;
}
