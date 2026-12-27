import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { calendar, practice, puzzle, question } from "./game";
import { clues, friends, stickerPages, type Word } from "./words";
import { collectDailySticker, kidsKey, newFreePlay, openPuzzle, remember, resume, stickerBook } from "./save";
import { metadata, pagePath } from "../searchPages";

const day = "2026-12-26";

describe("Picture ladders", () => {
  const dateAt = (i: number) => new Date(Date.parse(day) + i * 86400000).toISOString().slice(0, 10);
  it("offers two different short clues per dictionary word and distinct sticker pictures", () => {
    const dictionary = new Set(
      readFileSync(new URL("../../../public/dict/twl06.txt", import.meta.url), "utf-8")
        .toUpperCase()
        .split(/\r?\n/),
    );
    const prompts = new Set<string>();
    for (const [word, [picture, first, second]] of Object.entries(clues)) {
      expect(word).toMatch(/^[A-Z]{3}$/);
      expect(dictionary.has(word)).toBe(true);
      expect(picture).toBeTruthy();
      for (const clue of [first, second]) {
        expect(clue.length).toBeGreaterThan(0);
        expect(clue.length).toBeLessThanOrEqual(40);
        expect(clue).not.toMatch(new RegExp("\\b" + word + "\\b", "i"));
        prompts.add(clue);
      }
    }
    expect(prompts.size).toBe(Object.keys(clues).length * 2);
    expect(prompts.size).toBeGreaterThanOrEqual(480);
    expect(stickerPages.every((page) => page.words.length === 12)).toBe(true);
    expect(new Set(friends.map((word) => clues[word][0])).size).toBe(60);
  });

  it("can solve every daily and free chain with three distinct choices at each step", () => {
    const seen = new Set<string>();
    const firstYear = new Set<Word>();
    const played = new Set<string>();
    for (const free of [false, true]) {
      const total = free ? practice.length : calendar.length;
      const previous = new Map<Word, string>();
      for (let i = 0; i < total; i++) {
        const { trail, riddles } = free ? puzzle(day, i + 1) : puzzle(dateAt(i));
        const key = trail.join("-");
        if (
          ![4, 5].includes(trail.length) ||
          new Set(trail).size !== trail.length ||
          !trail.every((w) => Object.prototype.hasOwnProperty.call(clues, w)) ||
          !friends.includes(trail[trail.length - 1]) ||
          seen.has(key) ||
          seen.has([...trail].reverse().join("-"))
        )
          throw Error("Invalid or repeated chain " + key);
        seen.add(key);
        for (let step = 0; step < trail.length - 1; step++) {
          const { word, next, choices, position, answer } = question(trail, step);
          if (
            choices.length !== 3 ||
            new Set(choices).size !== 3 ||
            choices.includes(word[position]) ||
            !choices.includes(answer) ||
            word.slice(0, position) + answer + word.slice(position + 1) !== next ||
            next !== trail[step + 1]
          )
            throw Error("Unsolvable step " + step + " in " + key);
          if (!riddles[step] || riddles[step] === previous.get(next))
            throw Error("Missing or repeated clue in " + key);
          previous.set(next, riddles[step]);
          if (!free) {
            played.add(riddles[step]);
            if (i < 365) firstYear.add(next);
          }
        }
      }
    }
    expect(firstYear.size).toBe(Object.keys(clues).length);
    expect(played.size).toBe(Object.keys(clues).length * 2);
    expect(calendar.length).toBeGreaterThanOrEqual(10080);
    expect(practice.length).toBeGreaterThanOrEqual(2400);
    expect(seen.size).toBe(calendar.length + practice.length);
  });

  it("keeps all words fresh for seven puzzles even when the decks wrap", () => {
    for (const deck of [calendar, practice]) {
      const last = new Map<string, number>();
      for (const [i, line] of deck.concat(deck.slice(0, 6)).entries()) {
        for (const word of line.toUpperCase().split(" ")) {
          if (i - (last.get(word) ?? -7) < 7) throw Error("Repeated " + word + " on puzzle " + i);
          last.set(word, i);
        }
      }
    }
    expect(puzzle(dateAt(calendar.length))).toEqual(puzzle(day));
    expect(puzzle(day, practice.length + 1)).toEqual(puzzle(day, 1));
  });

  it("rotates free play goal words starting after today's goal", () => {
    for (let i = 0; i < 365; i++) {
      const date = dateAt(i);
      const goals = friends.map((_, n) => puzzle(date, n + 1).trail.slice(-1)[0]);
      expect(new Set(goals)).toEqual(new Set(friends));
      expect(goals[goals.length - 1]).toBe(puzzle(date).trail.slice(-1)[0]);
    }
  });

  it("resolves Kids links before account startup on static hosts", () => {
    for (const path of ["/kids", "/Kids/", "/kids/index.html", "/kids.html"])
      expect(pagePath(path)).toBe("/kids");
    expect(metadata("/kids").url).toBe("https://morphchaingame.com/kids");
  });
});

describe("Device sticker book", () => {
  beforeEach(() => localStorage.clear());

  it("resumes the right chain and starts fresh at midnight while keeping stickers", () => {
    const today = { ...resume(day), step: 1 };
    remember(today);
    const free = { ...openPuzzle(day, true), step: 2 };
    remember(free);
    expect(resume(day)).toEqual(free);
    expect(openPuzzle(day, false)).toEqual(today);
    const another = newFreePlay(day);
    expect(another.index).toBe(2);
    expect(another.step).toBe(0);
    remember(another);
    expect(openPuzzle(day, false)).toEqual(today);
    expect(collectDailySticker(today)).toBe(false);
    const solved = { ...today, step: today.trail.length - 1 };
    expect(collectDailySticker(solved)).toBe(true);
    expect(collectDailySticker(solved)).toBe(false);
    expect(resume("2026-12-27")).toMatchObject({ step: 0, index: 0 });
    expect(stickerBook()).toEqual(["DOG"]);
    for (let i = 0; i < localStorage.length; i++) expect(localStorage.key(i)).toMatch(/^morph\.kids\./);
  });

  it("keeps a launch-day puzzle and sticker when an older save is opened", () => {
    localStorage.setItem(kidsKey + "DOG", "1");
    localStorage.setItem(kidsKey + "free", JSON.stringify({ day, index: 1, step: 2 }));
    const old = openPuzzle(day, true);
    expect(old.trail).toEqual(["RUG", "BUG", "BUD", "BED", "BEE"]);
    expect(old.step).toBe(2);
    remember({ ...old, step: 3 });
    expect(resume(day)).toMatchObject({ trail: old.trail, step: 3 });
    const next = newFreePlay(day);
    remember(next);
    expect(resume(day)).toMatchObject(puzzle(day, 2));
    expect(stickerBook()).toEqual(["DOG"]);
    expect(collectDailySticker({ ...old, step: old.trail.length - 1 })).toBe(false);
    expect(stickerBook()).toEqual(["DOG"]);
  });

  it("rejects all practice wins, even a chain that ends on today's sticker", () => {
    const daily = openPuzzle(day, false);
    for (let index = 1; index <= practice.length; index++) {
      const free = { ...daily, ...puzzle(day, index), index };
      const solved = { ...free, step: free.trail.length - 1 };
      if (collectDailySticker(solved)) throw Error("Free play awarded a sticker at " + index);
    }
    expect(collectDailySticker({ ...daily, index: 1, step: daily.trail.length - 1 })).toBe(false);
    expect(collectDailySticker({ ...daily, day: "2026-12-27", step: daily.trail.length - 1 })).toBe(false);
    expect(stickerBook()).toEqual([]);
  });

  it("makes all 60 stickers available through daily puzzles alone", () => {
    for (let i = 0; i <= friends.length; i++) {
      const date = new Date(Date.parse(day) + i * 86400000).toISOString().slice(0, 10);
      const daily = openPuzzle(date, false);
      expect(collectDailySticker({ ...daily, step: daily.trail.length - 1 })).toBe(i < friends.length);
    }
    expect(stickerBook()).toEqual(friends);
  });

  it("never renders words or arbitrary steps from damaged browser data", () => {
    localStorage.setItem(kidsKey + "today", JSON.stringify({ day, index: 0, step: 1000, trail: ["BAD"] }));
    expect(resume(day)).toMatchObject({ step: 0, trail: puzzle(day).trail });
    localStorage.setItem(kidsKey + "free", JSON.stringify({ day, index: -100, step: 2 }));
    expect(openPuzzle(day, true)).toMatchObject({ index: 1, step: 0 });
    localStorage.setItem(kidsKey + "today", "not JSON");
    expect(resume(day).step).toBe(0);
  });
});
