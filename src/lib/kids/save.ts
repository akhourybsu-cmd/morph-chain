import { localData } from "../localData";
import { readLocal, saveLocal } from "../records";
import { launchDay, originalFreePlay, puzzle } from "./game";
import { friends } from "./words";

// Only positions are stored. The words and choices are always rebuilt from
// the reviewed deck. Daily and free play have separate, bounded slots.
export const kidsKey = "morph.kids.v1.";
const slot = (free: boolean) => kidsKey + (free ? "free" : "today");
type Position = { day: string; index: number; step: number; edition?: number };

export function openPuzzle(day: string, free: boolean) {
  const saved = readLocal<Position>(slot(free));
  const current = saved?.day === day;
  const index = !free
    ? 0
    : current && Number.isSafeInteger(saved.index) && saved.index > 0 && saved.index < 1e9
      ? saved.index
      : 1;
  const original =
    day === launchDay && current && index > 0 && saved.index === index && (saved.edition ?? 1) === 1;
  const { trail, riddles } = original ? originalFreePlay(index) : puzzle(day, index);
  const step =
    current &&
    saved.index === index &&
    Number.isInteger(saved.step) &&
    saved.step >= 0 &&
    saved.step < trail.length
      ? saved.step
      : 0;
  return { day, index, trail, riddles, step, edition: original ? 1 : 2 };
}

export type Round = ReturnType<typeof openPuzzle>;

export function remember({ day, index, step, edition }: Round) {
  saveLocal(slot(index > 0), { day, index, step, edition });
  saveLocal(kidsKey + "mode", index ? day : null);
}

export function resume(day: string) {
  return openPuzzle(day, readLocal(kidsKey + "mode") === day);
}

export function newFreePlay(day: string) {
  const old = openPuzzle(day, true);
  const index = old.index >= 999999999 ? 1 : old.index + 1;
  return { day, index, ...puzzle(day, index), step: 0, edition: 2 };
}

// One flag per friend makes repeat wins and concurrent tabs harmless.
export const stickerBook = () => friends.filter((word) => localData.getItem(kidsKey + word) === "1");

// Free play can end on the very same word as today's puzzle. Only the
// completed daily chain can unlock its sticker, even after a replay.
export function collectDailySticker({ day, index, step, trail }: Round): boolean {
  if (index !== 0 || step !== trail.length - 1) return false;
  const daily = puzzle(day).trail;
  if (daily.length !== trail.length || daily.some((word, i) => word !== trail[i])) return false;
  const key = kidsKey + daily[step];
  if (localData.getItem(key) === "1") return false;
  localData.setItem(key, "1");
  return true;
}
