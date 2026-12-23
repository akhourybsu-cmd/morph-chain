import type { Tile } from "./gridGenerator";
import type { MedalType } from "../gridAchievements";

export const COLOR_MOVES = 15;
export const CLASSIC_MOVES = 20;
export const LAYER_BONUS = 10;
export type GridRules = "colors" | "classic";
export const shades = [
  { name: "Mint", fill: "#8ae8c5", icon: "🟩" },
  { name: "Sky", fill: "#89d5ff", icon: "🟦" },
  { name: "Lilac", fill: "#c0a3ff", icon: "🟪" },
  { name: "Rose", fill: "#ffa4cf", icon: "🩷" },
  { name: "Coral", fill: "#ff9986", icon: "🟥" },
  { name: "Peach", fill: "#ffc37e", icon: "🟧" },
];
export function shade(level: number) {
  return level > 0 ? shades[(level - 1) % shades.length] : { name: "Blank", fill: "#fffaf0", icon: "⬜" };
}

export const medalScores = { bronze: 60, silver: 90, gold: 110, platinum: 135 };
export const medalOrder = ["bronze", "silver", "gold", "platinum"] as const;
export function colorMedal(score: number): MedalType {
  return [...medalOrder].reverse().find(name => score >= medalScores[name]) ?? "none";
}

export function colorProgress(levels: number[]) {
  const layers = Math.min(...levels);
  const filled = levels.filter(level => level > layers).length;
  const score = levels.reduce((a, b) => a + b, 0) + layers * LAYER_BONUS;
  return { layers, filled, score };
}

// A single projection powers previews, saved scores, and the actual move.
// A completed layer is the minimum level across all 25 tiles. Surplus levels
// count toward the next layer and no tile can ever stop scoring.
export function colorMove(tiles: Tile[], path: number[]) {
  const levels = tiles.map(t => t.progress);
  const before = colorProgress(levels);
  const power = path.filter(i => tiles[i].isPower);
  for (const i of path) levels[i]++;
  for (const i of power) levels[i]++;
  // Prefer the lowest levels. Row order breaks ties so the same trace always
  // previews the same highlighted bonus tiles, even after a reload.
  const bonus = tiles.map((_, i) => i).filter(i => !path.includes(i))
    .sort((a, b) => levels[a] - levels[b] || a - b)
    .slice(0, Math.min(3, Math.max(0, path.length - 4)));
  for (const i of bonus) levels[i]++;
  const after = colorProgress(levels);
  return {
    levels, bonus, power, ...after, total: after.score - before.score,
    layerPoints: (after.layers - before.layers) * LAYER_BONUS,
  };
}
