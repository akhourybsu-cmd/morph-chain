import { getDailySequenceNumber } from "../dateUtils";
import { SeededRandom } from "../grid/seededRNG";
import { clues, friends, originalWords, stickerPages, type Word } from "./words";
import { buildTrails, shuffle } from "./trails";
import dailyText from "./calendar.txt?raw";
import practiceText from "./practice.txt?raw";

// These decks are built offline by scripts/build-kids-calendar.ts. Read just
// the current puzzle, including which of the two clues each answer uses.
export const calendar = dailyText.trim().split(/\r?\n/);
export const practice = practiceText.trim().split(/\r?\n/);
export const launchDay = "2026-12-26";

function decode(entry: string) {
  const words = entry.split(" ");
  const trail = words.map((word) => word.toUpperCase() as Word);
  const riddles = trail.slice(1).map((word, i) => clues[word][words[i + 1] === word ? 1 : 2]);
  return { trail, riddles };
}

export function puzzle(day: string, index = 0) {
  const n = getDailySequenceNumber(launchDay, day) - 1;
  if (!index) return decode(calendar[n % calendar.length]);

  // Start after today's sticker in a different set of chains. Advancing
  // a full set plus one each day also varies the first free puzzle.
  return decode(practice[(n * (friends.length + 1) + index - 1) % practice.length]);
}

// The first release saved a free-play position, not its words. Rebuild
// that one pack only if a child was mid-chain on launch day at the update.
export function originalFreePlay(index: number) {
  const goals = stickerPages[0].words;
  const goal = goals[index % goals.length];
  const pack = buildTrails(originalWords)(goal);
  const opener = pack.findIndex((path) => path.join(" ") === calendar[0]);
  if (opener >= 0) {
    pack[opener] = pack[0];
    pack.shift();
  }
  const slot = (Math.floor((index - 1) / goals.length) + 7) % pack.length;
  return decode(pack[slot].join(" "));
}

const familyOf = (word: Word, position: number) => word.slice(0, position) + "_" + word.slice(position + 1);
const families = new Map<string, string>();
for (const word of Object.keys(clues) as Word[]) {
  for (let i = 0; i < 3; i++) {
    const key = familyOf(word, i);
    families.set(key, (families.get(key) ?? "") + word[i]);
  }
}

// Some word families have only two or three entries. Supply just the
// missing choices by hand. Never fill a blank with a random alphabet
// letter. These decoys (including phonics sounds) never become trail words.
const extras: Record<string, string> = {
  BE_: "T",
  B_B: "AU",
  B_D: "I",
  B_E: "AI",
  B_N: "AE",
  B_T: "U",
  B_Y: "E",
  CU_: "E",
  C_B: "E",
  C_P: "OE",
  C_T: "E",
  DA_: "B",
  DE_: "FM",
  DI_: "MD",
  DO_: "C",
  D_E: "AU",
  D_G: "E",
  D_Y: "EW",
  EA_: "SY",
  FA_: "DB",
  FE_: "WT",
  FO_: "RE",
  FU_: "LM",
  F_G: "EU",
  F_N: "E",
  F_R: "OE",
  F_X: "AE",
  F_Y: "IO",
  GA_: "ML",
  GE_: "LY",
  G_M: "AY",
  G_T: "AU",
  HI_: "M",
  H_D: "OE",
  H_G: "IE",
  H_M: "EI",
  H_P: "AU",
  JO_: "B",
  J_G: "A",
  J_T: "AU",
  J_Y: "UE",
  KI_: "NP",
  LE_: "N",
  LI_: "T",
  LO_: "P",
  L_D: "O",
  L_G: "A",
  L_P: "OE",
  L_T: "AI",
  ME_: "DW",
  MO_: "D",
  MU_: "X",
  M_D: "EI",
  M_M: "AE",
  M_N: "IO",
  M_P: "EI",
  M_T: "IU",
  M_X: "OU",
  NA_: "BM",
  NE_: "DX",
  NO_: "R",
  N_T: "A",
  N_W: "AI",
  OA_: "F",
  O_T: "FP",
  PO_: "WD",
  PU_: "N",
  P_G: "O",
  P_N: "U",
  P_P: "AE",
  RO_: "E",
  RU_: "T",
  R_D: "AI",
  R_G: "EI",
  R_N: "EI",
  R_P: "OE",
  R_T: "EU",
  R_W: "EI",
  SI_: "R",
  SU_: "BP",
  S_N: "AI",
  S_P: "OU",
  S_T: "AO",
  S_W: "U",
  TE_: "D",
  TI_: "C",
  TU_: "TX",
  T_E: "A",
  T_G: "IO",
  T_P: "U",
  T_Y: "AE",
  WA_: "X",
  WE_: "N",
  WI_: "TZ",
  WO_: "KF",
  W_G: "EU",
  W_N: "AE",
  W_Y: "EO",
  Y_M: "IO",
  ZA_: "KM",
  ZI_: "TN",
  Z_G: "OU",
  Z_P: "OE",
  _AB: "TD",
  _AK: "BL",
  _AS: "C",
  _EA: "Y",
  _EG: "K",
  _EW: "F",
  _HY: "TU",
  _ID: "D",
  _IE: "H",
  _IX: "P",
  _LY: "PW",
  _OB: "J",
  _OD: "P",
  _OE: "FR",
  _ON: "B",
  _OX: "LS",
  _RY: "C",
  _UD: "CS",
  _UP: "RS",
  _YE: "ER",
};

export function question(trail: Word[], step: number) {
  const word = trail[step];
  const next = trail[step + 1];
  const position = [...word].findIndex((letter, i) => next[i] !== letter);
  const answer = next[position];
  const random = new SeededRandom(trail.join("/") + step);
  // Prefer other real, familiar words. Only the picture's answer advances.
  // An incorrect guess never puts an unreviewed word on screen.
  const family = familyOf(word, position);
  const alternatives = [...families.get(family)!].filter(
    (letter) => letter !== answer && letter !== word[position],
  );
  const others = [...shuffle(alternatives, random), ...(extras[family] ?? "")].slice(0, 2);
  const choices = shuffle([answer, ...others], random);
  return { word, next, position, answer, choices };
}
