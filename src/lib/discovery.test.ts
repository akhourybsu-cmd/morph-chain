import { beforeEach, describe, expect, it } from "vitest";
import { compareScore, datedPath, edition, forwardsVisitors, parseRound, shareUrl, type Board } from "./links";
import { metadata, pages } from "./searchPages";
import { keepResult, lastWeek, recentResults, sourceOf, syncedResults } from "./engagement";
import { setPlayerScope } from "./localData";
import { openChain, advanceChain, nextHint } from "./chain/round";
import { puzzleForDay } from "./gameLogic";
import { emptyProgress } from "./player/progress";

const today = "2026-12-23";
const query = (url: string) => new URL(url, "https://www.morphchaingame.com").searchParams;
beforeEach(() => {
  setPlayerScope("");
  localStorage.clear();
});

describe("Puzzle invitations", () => {
  for (const b of ["4", "5", "grid"] as Board[])
    it("preserves " + b + " over midnight without leaking answers", () => {
      const qs = query(datedPath(b, today, b === "grid" ? 125 : 4, true));
      expect(qs.get("length")).toBe(b === "5" ? "5" : null);
      expect(parseRound(qs, today, b).past).toBe(false);
      const later = parseRound(qs, "2026-12-24", b);
      expect(later.day).toBe(today);
      expect(later.target).toBe(b === "grid" ? 125 : 4);
      expect(later.past).toBe(true);
      expect(later.hard).toBe(b !== "grid");
      expect(edition(later.day)).toBe(444);
      expect(Array.from(qs.keys()).every((k) => ["day", "length", "hard", "beat"].includes(k))).toBe(true);
    });
  it("rejects invalid dates, future challenges and numeric junk", () => {
    for (const d of ["2026-02-30", "2025-01-01", "2026-12-24", "abc", ""]) {
      expect(parseRound(query(datedPath("grid", d, 104)), today, "grid")).toMatchObject({
        day: today,
        past: false,
        target: undefined,
      });
    }
    for (const s of ["0", "-1", "42.1", "Infinity", "2e2", "<a>", "4000", ""])
      expect(parseRound(new URLSearchParams({ day: today, beat: s }), today, "grid").target).toBeUndefined();
    expect(
      parseRound(new URLSearchParams({ day: "2026-11-23", mode: "practice", beat: "12" }), today, "4").target,
    ).toBeUndefined();
  });
  it("rejects Grid scores outside a 15-move game without changing the selected date", () => {
    for (const score of [1, 59, 566, 1000]) {
      const parsed = parseRound(query(datedPath("grid", today, score)), "2026-12-24", "grid");
      expect(parsed).toMatchObject({ day: today, past: true, target: undefined });
    }
    expect(parseRound(query(datedPath("grid", today, 60)),today,"grid").target).toBe(60);
  });

  it("compares lower Chain counts and higher Grid scores, sharing ties", () => {
    expect(compareScore("5", 4, 3)).toContain("beat");
    expect(compareScore("grid", 104, 103)).toContain("led");
    expect(compareScore("4", 4, 4)).toContain("matched");
  });
  it("doesn't double count weekly results or mix guest and account play", () => {
    const p = puzzleForDay(4, today);
    let round = openChain(p, false);
    keepResult(round);
    expect(recentResults(today)).toHaveLength(0);
    while (!round.completed) round = advanceChain(p, round, nextHint(p, round));
    keepResult(round);
    keepResult(round);
    expect(recentResults(today)).toEqual([
      { day: today, board: "4", won: true, score: 3, hints: 0, hard: false },
    ]);
    expect(recentResults("2026-12-30")).toEqual([]);
    setPlayerScope("another");
    expect(recentResults(today)).toEqual([]);
    expect(lastWeek("2027-01-01")[6]).toBe("2026-12-26");
  });
});

describe("Discovery", () => {
  it("sets distinct titles, absolute artwork, base URLs and private exclusions", () => {
    expect(new Set(Object.keys(pages).map((path) => metadata(path).title)).size).toBe(Object.keys(pages).length);
    expect(metadata("/grid").tags["og:image"]).toBe("https://www.morphchaingame.com/preview-grid.png");
    expect(metadata("/chain").url).toBe(shareUrl("chain"));
    for (const path of ["/friends", "/week", "/unknown"]) expect(metadata(path).tags.robots).toContain("noindex");
  });
  it("includes a guest finish copied at sign-up in synced recaps", () => {
    const p = puzzleForDay(4, today);
    let r = openChain(p, false);
    while (!r.completed) r = advanceChain(p, r, nextHint(p, r));
    const initial = emptyProgress(today);
    initial.four = r;
    expect(syncedResults([{ slot: "initial", data: { initial, at: 1 } }])).toMatchObject([
      { day: today, board: "4", score: 3, won: true },
    ]);
  });
  it("separates directory and short social links without storing referral paths", () => {
    for (const site of ["dledex", "dailyguessinggames", "krillionverse", "dlehunt"]) {
      expect(sourceOf("", "https://www." + site + ".com/list?ref=example")).toBe(site);
    }
    expect(sourceOf("", "https://t.co/abcdef")).toBe("x");
    expect(sourceOf("", "https://dledex.example.com/private")).toBe("other");
  });
  it("limits source labels to fixed channels", () => {
    expect(sourceOf("?src=an-email-or-invite", "")).toBe("direct");
    expect(sourceOf("?utm_source=Instagram", "")).toBe("instagram");
    expect(sourceOf("", "https://www.google.com/search?q=private")).toBe("google");
    expect(sourceOf("", "https://example.com/secret")).toBe("other");
  });
});

describe("First-time visitors", () => {
  it("stay on the custom domain instead of being reloaded", () => {
    expect(forwardsVisitors("morphchaingame.com")).toBe(false);
    expect(forwardsVisitors("www.morphchaingame.com")).toBe(false);
  });
  it("are still moved off the old address", () => {
    expect(forwardsVisitors("morph-games.lovable.app")).toBe(true);
  });
});
