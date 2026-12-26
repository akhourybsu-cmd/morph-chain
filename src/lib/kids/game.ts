import { getDailySequenceNumber } from "../dateUtils";
import { SeededRandom } from "../grid/seededRNG";
import { clues, friends, type Word } from "./words";

const words = Object.keys(clues) as Word[];

function oneChange(a: Word, b: Word) {
  return Number(a[0] !== b[0]) + Number(a[1] !== b[1]) + Number(a[2] !== b[2]) === 1;
}

function shuffle<T>(items: T[], random: SeededRandom) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = random.nextInt(0, i);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Build backwards from the sticker. A clue always has a solution. Don't
// repeat a word or let a single letter skip over a clue on this trail.
const neighbors = new Map(words.map((word) => [word, words.filter((next) => oneChange(word, next))]));
function trailsTo(goal: Word) {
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
}

const packs = friends.map(trailsTo);
// Start with a familiar example, then spread each animal's puzzles evenly
// across the calendar. The first twelve puzzles feature all twelve friends.
const first = packs[0].findIndex((path) => path.join("-") === "CAT-HAT-HOT-DOT-DOG");
if (first > 0) [packs[0][0], packs[0][first]] = [packs[0][first], packs[0][0]];
export const calendar = packs
  .flatMap((pack) => pack.map((trail, index) => ({ trail, order: index / pack.length })))
  .sort((a, b) => a.order - b.order)
  .map((p) => p.trail);

export function puzzle(day: string, practice = 0) {
  const n = getDailySequenceNumber("2026-12-26", day) - 1;
  const daily = calendar[n % calendar.length];
  if (!practice) return daily;

  // Rotate through every animal before repeating one in free play, never
  // offering today's exact ladder. No random draws are needed on reload.
  const goalIndex = friends.indexOf(daily[daily.length - 1]);
  const pack = packs[(goalIndex + practice) % friends.length].filter((path) => path !== daily);
  return pack[(n + Math.floor((practice - 1) / friends.length) + 7) % pack.length];
}

// Some word families have only two or three entries. Supply just the
// missing choices by hand. Never fill a blank with a random alphabet
// letter. These decoys (including phonics sounds) never become trail words.
const extras: Record<string, string> = {
  BA_: "RY",
  BE_: "GT",
  BI_: "T",
  BO_: "O",
  B_D: "AI",
  B_G: "O",
  B_N: "AE",
  CO_: "D",
  CU_: "E",
  C_B: "AE",
  C_P: "OE",
  C_T: "E",
  DO_: "CE",
  D_G: "UE",
  FO_: "RE",
  F_G: "EU",
  F_N: "E",
  F_X: "AE",
  HA_: "DY",
  HO_: "GW",
  HU_: "BM",
  JA_: "WY",
  J_G: "AI",
  KI_: "NP",
  LI_: "ET",
  L_G: "AU",
  MA_: "NY",
  MU_: "MX",
  M_P: "EI",
  N_T: "OI",
  PE_: "G",
  PI_: "E",
  PO_: "DW",
  P_N: "U",
  P_T: "A",
  RA_: "NY",
  RO_: "ET",
  RU_: "BT",
  R_D: "AI",
  SE_: "TW",
  SI_: "PR",
  TE_: "DE",
  TI_: "CE",
  TO_: "EN",
  TU_: "TX",
  T_N: "AO",
  T_P: "U",
  WE_: "DN",
  _AM: "Y",
  _AR: "EF",
  _EA: "Y",
  _ED: "FL",
  _EE: "FT",
  _EN: "D",
  _ID: "DH",
  _IX: "P",
  _OW: "N",
  _OX: "LS",
  _OY: "JS",
  _UB: "HS",
  _UD: "CD",
  _UT: "P",
};

export function question(trail: Word[], step: number) {
  const word = trail[step];
  const next = trail[step + 1];
  const position = [...word].findIndex((letter, i) => next[i] !== letter);
  const answer = next[position];
  const random = new SeededRandom(trail.join("/") + step);
  // Prefer other real, familiar words. Only the picture's answer advances.
  // An incorrect guess never puts an unreviewed word on screen.
  const alternatives = neighbors
    .get(word)!
    .map((other) => other[position])
    .filter((letter) => letter !== answer && letter !== word[position]);
  const family = word.slice(0, position) + "_" + word.slice(position + 1);
  const others = [...shuffle(alternatives, random), ...(extras[family] ?? "")].slice(0, 2);
  const choices = shuffle([answer, ...others], random);
  return { word, next, position, answer, choices };
}
