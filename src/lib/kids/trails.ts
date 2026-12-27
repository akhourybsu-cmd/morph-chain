import { SeededRandom } from "../grid/seededRNG";
import type { Word } from "./words";

function oneChange(a: Word, b: Word) {
  return Number(a[0] !== b[0]) + Number(a[1] !== b[1]) + Number(a[2] !== b[2]) === 1;
}

export function shuffle<T>(items: T[], random: SeededRandom) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = random.nextInt(0, i);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Build backwards from the sticker. A clue always has a solution. Don't
// repeat a word or let a single letter skip over a clue on this trail.
export function buildTrails(words: Word[]) {
  const neighbors = new Map(words.map((word) => [word, words.filter((next) => oneChange(word, next))]));
  return function trailsTo(goal: Word) {
    const trails: Word[][] = [];
    function extend(path: Word[]) {
      if (path.length >= 4) trails.push(path);
      if (path.length === 5) return;
      for (const prev of neighbors.get(path[0])!) {
        if (path.some((word, i) => prev === word || (i > 0 && oneChange(prev, word)))) continue;
        extend([prev, ...path]);
      }
    }
    extend([goal]);
    return shuffle(trails, new SeededRandom("kids-" + goal));
  };
}
