import { CLASSIC_MOVES, COLOR_MOVES, colorProgress, type GridRules } from "./colors";
import type { GridGameState } from "../gridStorage";
import { elapsedMs } from "../dateUtils";

export const gridLimit = (rules: GridRules) => rules === "classic" ? CLASSIC_MOVES : COLOR_MOVES;

export const CHARGED_WORD_LENGTH = 5;

// Restoration, badge progress and credit all read the same tile levels. Cached
// scores, layers and finish flags can be stale after an interrupted save.
export function gridSnapshot(saved: GridGameState | null | undefined, seed: string, fresh: GridRules = "colors") {
  if (!saved || saved.dailySeed !== seed) return null;
  const { moves, grid, submittedWords: words } = saved;
  const rules = saved.rules ?? (moves || saved.hintsUsed ? "classic" : fresh);
  const colors = rules === "colors";
  if ((!colors && rules !== "classic") || !Number.isInteger(moves) || moves < 0 || moves > gridLimit(rules) ||
      !Array.isArray(words) || words.length !== moves ||
      !words.every(w => typeof w?.word === "string" && (!colors || /^[A-Z]{4,25}$/.test(w.word))) ||
      (colors && new Set(words.map(w => w.word)).size !== moves) ||
      !Array.isArray(grid) || grid.length !== 5 ||
      !grid.every((row, r) => Array.isArray(row) && row.length === 5 && row.every((t, c) =>
        t?.row === r && t.col === c && /^[A-Z]$/.test(t.char) && Number.isInteger(t.progress) &&
        t.progress >= 0 && t.progress <= (colors ? 2 * moves : 2)))) return null;

  const levels = grid.flat().map(t => t.progress);
  const purpleCount = levels.filter(level => level >= 2).length;
  const { layers, score } = colorProgress(levels);
  const won = colors ? moves === COLOR_MOVES : purpleCount === 25;
  return {
    rules, levels, moves, wordsSubmitted: words.length, won, purpleCount, layers: colors ? layers : undefined,
    score: colors ? score : saved.score ?? 0, topLevel: Math.max(...levels),
    longestWord: Math.max(0, ...words.map(w => w.word.length)),
    chargedWord: colors && words.some(w => w.power > 0 && w.word.length >= CHARGED_WORD_LENGTH),
    usedPowerTile: saved.usedPowerTile === true || words.some(w => w.power > 0),
    usedCorner: saved.usedCorner === true, usedDiagonal: saved.usedDiagonal === true,
    reusedMaxTile: saved.reusedMaxTile, hintsUsed: saved.hintsUsed,
    timeMs: elapsedMs(saved.startTime, words[moves - 1]?.timestamp),
  };
}
