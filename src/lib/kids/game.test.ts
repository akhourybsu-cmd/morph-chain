import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { calendar, puzzle, question } from "./game";
import { clues, friends } from "./words";
import { collect, kidsKey, newFreePlay, openPuzzle, remember, resume, stickerBook } from "./save";
import { metadata, pagePath } from "../searchPages";

const day = "2026-12-26";

describe("Picture ladders", () => {
  it("can finish every daily using only reviewed words and the offered letters", () => {
    const dictionary = new Set(
      readFileSync(new URL("../../../public/dict/twl06.txt", import.meta.url), "utf-8")
        .toUpperCase()
        .split(/\r?\n/),
    );
    const seen = new Set<string>();
    const used = new Set<string>();
    for (let i = 0; i < calendar.length; i++) {
      const date = new Date(Date.parse(day) + i * 86400000).toISOString().slice(0, 10);
      const trail = puzzle(date);
      expect([4, 5]).toContain(trail.length);
      expect(new Set(trail).size).toBe(trail.length);
      expect(friends).toContain(trail[trail.length - 1]);
      seen.add(trail.join("-"));
      for (const word of trail) {
        expect(word).toMatch(/^[A-Z]{3}$/);
        expect(dictionary.has(word)).toBe(true);
        expect(clues[word].every(Boolean)).toBe(true);
        used.add(word);
      }
      for (let step = 0; step < trail.length - 1; step++) {
        const { word, choices, position, answer, next } = question(trail, step);
        expect(choices).toHaveLength(3);
        expect(new Set(choices).size).toBe(3);
        expect(choices).not.toContain(word[position]);
        expect(choices).toContain(answer);
        expect(word.slice(0, position) + answer + word.slice(position + 1)).toBe(next);
        expect(next).toBe(trail[step + 1]);
      }
    }
    expect(used.size).toBe(Object.keys(clues).length);
    expect(seen.size).toBe(calendar.length);
    expect(seen.size).toBeGreaterThan(365 * 3);
  });

  it("rotates through all friends in free play without copying the daily", () => {
    for (let i = 0; i < 365; i++) {
      const date = new Date(Date.parse(day) + i * 86400000).toISOString().slice(0, 10);
      const practice = friends.map((_, n) => puzzle(date, n + 1));
      expect(new Set(practice.map((path) => path[path.length - 1]))).toEqual(new Set(friends));
      expect(practice).not.toContainEqual(puzzle(date));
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
    collect("CAT");
    collect("CAT");
    collect("PEN");
    expect(resume("2026-12-27")).toMatchObject({ step: 0, index: 0 });
    expect(stickerBook()).toEqual(["CAT"]);
    for (let i = 0; i < localStorage.length; i++) expect(localStorage.key(i)).toMatch(/^morph\.kids\./);
  });

  it("never renders words or arbitrary steps from damaged browser data", () => {
    localStorage.setItem(kidsKey + "today", JSON.stringify({ day, index: 0, step: 1000, trail: ["BAD"] }));
    expect(resume(day)).toMatchObject({ step: 0, trail: puzzle(day) });
    localStorage.setItem(kidsKey + "free", JSON.stringify({ day, index: -100, step: 2 }));
    expect(openPuzzle(day, true)).toMatchObject({ index: 1, step: 0 });
    localStorage.setItem(kidsKey + "today", "not JSON");
    expect(resume(day).step).toBe(0);
  });
});
