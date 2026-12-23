import { SeededRandom } from "./seededRNG";
import { generateDailyGrid, isVowelChar, type Tile } from "./gridGenerator";
import { morphGrid, morphPowerRow } from "./morphMechanics";
import { calculateWordScore } from "./scoring";
import { isValidWord } from "./dictionary";
import type { GridGameState } from "../gridStorage";
import { CLASSIC_MOVES, COLOR_MOVES, colorMove, colorProgress, type GridRules } from "./colors";

export const gridLimit = (rules: GridRules) => rules === "classic" ? CLASSIC_MOVES : COLOR_MOVES;
export type GridRound = GridGameState & {
  rules: GridRules;
  route: number[];
  score: number;
  hintsUsed: number;
  rngState: number;
  isEnded: boolean;
  isWin: boolean;
};

// A reserve of recognizable words. Players can submit any 4+ letter word in
// the full dictionary. This shorter list is only used to construct a route.
export const ROUTE_WORDS = `
APPLE BEACH BLADE BLOOM BREAD BRICK BRING BRUSH CABLE CANDY CHAIN CHAIR
CHARM CHASE CHEST CHIME CHORD CLEAN CLEAR CLIMB CLOCK CLOUD COAST CORAL
CRANE CREAM CROWN DANCE DREAM DRIVE EARTH FIELD FLAME FLOAT FLOUR FRAME
FRUIT GLASS GLOVE GRACE GRAIN GRAPE GRASS GREEN HEART HONEY HORSE HOUSE
LIGHT LUNCH MAGIC MAPLE METAL MODEL MOUSE MUSIC NIGHT NORTH OCEAN PAINT
PEACH PEARL PILOT PLACE PLANE PLANT PLATE POINT POWER PRIDE PRIZE QUICK
RADIO RIVER ROUND SHAPE SHELL SHINE SHIRT SHORE SKATE SLEEP SMALL SMILE
SOLAR SOLID SOUND SOUTH SPACE SPARK SPEED SPOON SPORT STAGE STAND STARS
STEAM STONE STORM SWEET TABLE TEACH THING TIGER TORCH TOWER TRACK TRAIL
TRAIN TREES TRUCK TRUST WATER WHEEL WHITE WORLD WRITE YOUNG ZEBRA
`.trim().split(/\s+/);

export const adjacent = (a: number, b: number) =>
  a !== b && Math.abs(Math.floor(a / 5) - Math.floor(b / 5)) <= 1 && Math.abs(a % 5 - b % 5) <= 1;
const cells = Array.from({ length: 25 }, (_, i) => i);
const links = cells.map(i => cells.filter(j => adjacent(i, j)));

export function isPath(path: number[]) {
  return path.length <= 25 && new Set(path).size === path.length &&
    path.every((p, i) => Number.isInteger(p) && p >= 0 && p < 25 && (!i || adjacent(path[i - 1], p)));
}

export function wordOn(grid: Tile[][], path: number[]) {
  const flat = grid.flat();
  return path.map(i => flat[i].char).join("");
}

export function gridError(round: GridRound, path: number[]): string | null {
  if (round.isEnded || round.moves >= gridLimit(round.rules)) return "Round complete";
  if (path.length < 4) return "Connect at least 4 letters.";
  if (!isPath(path)) return "Use neighboring tiles once each.";
  const word = wordOn(round.grid, path);
  if (round.submittedWords.some(prev => prev.word === word)) return "You already played " + word + ".";
  if (!isValidWord(word)) return "That word isn’t in the dictionary.";
  return null;
}

// Classic mode always includes every row among the candidates. For n unfinished tiles,
// some row covers at least ceil(n/5) of them. A five-letter play also
// charges one more unfinished tile outside the path when possible.
// With r charges left, n >= ceil(r/2). Even the worst-case sequence
// 50,44,38,33,28,24,20,17,14,11,8,6,4,2,1,0 fits in 15 of the 20 moves.
// Alternate plays can cost tempo. The route is rebuilt after every morph.
function weave(grid: Tile[][], played: Set<string>, rng: SeededRandom, rules: GridRules) {
  const flat = grid.flat();
  let best: number[] = [];
  let bestValue = -Infinity;
  const lowest = Math.min(...flat.map(t => t.progress));
  for (let attempt = 0; attempt < 72; attempt++) {
    const path = [rng.choice(cells)];
    while (path.length < 5) {
      const next = links[path[path.length - 1]].filter(p => !path.includes(p));
      if (!next.length) break;
      path.push(rng.choice(next));
    }
    if (attempt < 5) {
      path.splice(0, path.length, ...cells.slice(5 * attempt, 5 * attempt + 5));
    }
    if (path.length !== 5) continue;
    // Keep a familiar word near the tiles the player needs for the next layer.
    const value = path.reduce((sum, p) => {
      const t = flat[p];
      if (rules === "classic") return sum + [11, 10, 0][t.progress];
      return sum + (t.progress === lowest ? 10 : 0) + (t.isPower ? 2 : 0) - t.progress * .2;
    }, 0) + rng.next();
    if (value > bestValue) {
      bestValue = value;
      best = path;
    }
  }
  // Fit the letters to the existing board to keep changes local.
  const candidates = ROUTE_WORDS.filter(word => !played.has(word) && isValidWord(word));
  if (!candidates.length) throw new Error("Grid word list unavailable");
  let match = -1;
  let choice = candidates[0];
  for (const word of candidates) {
    const value = best.reduce((sum, p, i) =>
      sum + (flat[p].char === word[i] ? 3 : flat[p].isVowel === isVowelChar(word[i]) ? 1 : 0), rng.next() * 3);
    if (value > match) {
      match = value;
      choice = word;
    }
  }
  best.forEach((p, i) => {
    flat[p].char = choice[i];
    flat[p].isVowel = isVowelChar(choice[i]);
  });
  return best;
}

export function openGrid(seed: string, saved?: GridGameState | null, now = Date.now(), freshRules: GridRules = "colors"): GridRound {
  const rng = new SeededRandom(seed + "-morph");
  // A board that already spent a turn or hint keeps its original rules and
  // receipt. All new daily and practice boards use the color score.
  const rules = saved?.rules ?? (saved?.moves || saved?.hintsUsed ? "classic" : freshRules);
  const colors = rules === "colors";
  if (saved?.dailySeed === seed && (colors || rules === "classic") &&
      Array.isArray(saved.grid) && saved.grid.length === 5 &&
      saved.grid.every((row, r) => Array.isArray(row) && row.length === 5 && row.every((t, c) =>
        t?.row === r && t.col === c && /^[A-Z]$/.test(t.char) && Number.isInteger(t.progress) &&
        t.progress >= 0 && t.progress <= (colors ? 2 * saved.moves : 2))) &&
      Array.isArray(saved.submittedWords) && saved.submittedWords.every(w => typeof w?.word === "string") &&
      saved.moves === saved.submittedWords.length && saved.moves <= gridLimit(rules)) {
    const grid = saved.grid.map(row => row.map(tile => ({ ...tile })));
    if (saved.rngState !== undefined) rng.restoreState(saved.rngState);
    const levels = grid.flat().map(t => t.progress);
    const purpleCount = levels.filter(level => level >= 2).length;
    const { layers, score } = colorProgress(levels);
    const isWin = colors ? saved.moves === COLOR_MOVES : purpleCount === 25;
    const round: GridRound = {
      ...saved, rules, grid, selected: [], score: colors ? score : saved.score ?? 0, route: saved.route ?? [],
      layers: colors ? layers : undefined, rngState: rng.getState(), hintsUsed: saved.hintsUsed ?? 0,
      isWin, isEnded: isWin || saved.moves === gridLimit(rules), purpleCount,
    };
    if (!round.isEnded && (!Array.isArray(round.route) || round.route.length !== 5 || gridError(round, round.route))) {
      round.route = weave(grid, new Set(saved.submittedWords.map(w => w.word)), rng, rules);
      round.rngState = rng.getState();
    }
    if (round.isEnded) round.route = [];
    return round;
  }
  const grid = generateDailyGrid(seed);
  const route = weave(grid, new Set(), rng, freshRules);
  grid.flat()[rng.choice(cells)].isPower = true;
  return {
    rules: freshRules, layers: freshRules === "colors" ? 0 : undefined, grid, route, dailySeed: seed, moves: 0, purpleCount: 0, score: 0, submittedWords: [],
    selected: [], isWin: false, isEnded: false, hintsUsed: 0, startTime: now, morphCount: 0,
    stabilizationCount: 0, rngState: rng.getState(),
  };
}

export function advanceGrid(round: GridRound, path: number[], now = Date.now()) {
  if (gridError(round, path)) return null;
  const rng = new SeededRandom(round.dailySeed + "-morph");
  rng.restoreState(round.rngState);
  const old = round.grid.flat();
  const word = wordOn(round.grid, path);
  const tiles = path.map(i => old[i]);
  const color = round.rules === "colors" ? colorMove(old, path) : null;
  const charged = round.grid.map(row => row.map(t => tiles.includes(t)
    ? { ...t, progress: color ? t.progress : Math.min(2, t.progress + 1), isPower: false }
    : t));
  let grid = morphGrid(charged, tiles, rng);
  const powerRows = new Set(tiles.filter(t => t.isPower).map(t => t.row));
  for (const r of powerRows) grid = morphPowerRow(grid, r, rng);
  const flat = grid.flat();
  const bonus: number[] = color?.bonus ?? [];
  if (color) {
    flat.forEach((t, i) => { t.progress = color.levels[i]; });
  } else {
    const eligible = cells.filter(p => !path.includes(p) && flat[p].progress < 2);
    while (eligible.length && bonus.length < Math.min(3, word.length - 4)) {
      const [p] = eligible.splice(rng.nextInt(0, eligible.length), 1);
      flat[p].progress++;
      bonus.push(p);
    }
  }
  const moves = round.moves + 1;
  const purpleCount = flat.filter(t => t.progress >= 2).length;
  const isWin = color ? moves === COLOR_MOVES : purpleCount === 25;
  const isEnded = isWin || moves >= gridLimit(round.rules);
  const played = new Set(round.submittedWords.map(w => w.word));
  played.add(word);
  const route = isEnded ? [] : weave(grid, played, rng, round.rules);
  const ripple = color ? 0 : flat.filter((t, p) => !path.includes(p) && t.char !== old[p].char &&
    tiles.some(s => Math.abs(t.row - s.row) + Math.abs(t.col - s.col) === 1)).length;
  const points = color ? { power: color.power.length, total: color.total }
    : calculateWordScore(word, tiles, ripple, powerRows.size > 0);
  const next: GridRound = {
    ...round, moves, grid, route, isEnded, isWin, purpleCount, morphCount: moves,
    score: color?.score ?? round.score + points.total, layers: color?.layers, rngState: rng.getState(),
    submittedWords: [...round.submittedWords, { word, timestamp: now, score: points.total, bonus: bonus.length,
      layerPoints: color?.layerPoints, power: color?.power.length }],
    usedPowerTile: round.usedPowerTile || powerRows.size > 0,
    usedCorner: round.usedCorner || [0, 4, 20, 24].includes(path[0]),
    usedDiagonal: round.usedDiagonal || tiles.slice(1).every((t, i) => t.row !== tiles[i].row && t.col !== tiles[i].col),
    reusedMaxTile: color ? undefined : round.reusedMaxTile || tiles.some(t => t.progress === 2),
    stabilizationCount: flat.filter(t => t.stabilized).length,
  };
  return { next, bonus, points, word, tiles, color };
}
