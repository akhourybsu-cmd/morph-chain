import { beforeEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { saveChainAchievements } from "@/lib/chainAchievements";
import { saveGridAchievements } from "@/lib/gridAchievements";
import { badgeBackup, importBadges } from "@/lib/collection";
import { loadStats } from "@/lib/storage";
import { BadgeShelf, MoveBadges, RoundBadges, SaveStatus } from "./Badges";

describe("Badge displays", () => {
  beforeEach(() => localStorage.clear());

  it("starts with the first win, a twelve-badge page and a clear save location", () => {
    const shelf = renderToStaticMarkup(<BadgeShelf game="chain" stats={loadStats()} streak={0} />);
    expect(shelf).toContain("0 / 48");
    expect(shelf).toContain("First Victory, locked");
    expect(shelf).toContain("0 / 1 win");
    expect(shelf.match(/, locked/g)).toHaveLength(12);
    expect(renderToStaticMarkup(<SaveStatus />)).toContain("saved in this browser");
  });

  it("shows earned dates after restoring and keeps the games separate", () => {
    saveChainAchievements(["perfect_solve", "first_win"], "2026-12-22");
    saveGridAchievements(["corner_start"]);
    const file = badgeBackup();
    localStorage.clear();
    importBadges(file);
    const chain = renderToStaticMarkup(<BadgeShelf game="chain" stats={loadStats()} streak={0} />);
    const grid = renderToStaticMarkup(<BadgeShelf game="grid" stats={loadStats()} streak={0} />);
    expect(chain).toContain("2 / 48");
    expect(chain).toContain("Diamond Chain, earned");
    expect(chain).toContain("Earned Dec 22, 2026");
    expect(grid).toContain("1 / 15");
    expect(grid).toContain("Corner Conqueror, earned");
    expect(grid).not.toContain("Dec 22");
  });

  it("keeps retired badges visible without changing either active total or advertising old rules", () => {
    saveChainAchievements(["position_specialist", "triple_threat"], "2025-12-22");
    saveGridAchievements(["word_hunter", "perfect_grid"]);
    const file = badgeBackup();
    localStorage.clear();
    expect(importBadges(file)).toBe(4);
    const chain = renderToStaticMarkup(<BadgeShelf game="chain" stats={loadStats()} streak={0} />);
    const grid = renderToStaticMarkup(<BadgeShelf game="grid" stats={loadStats()} streak={0} />);
    expect(chain).toContain("0 / 48");
    expect(chain).toContain("Earlier achievements · 2");
    expect(chain).toContain("Triple Threat");
    expect(chain).toContain("Earned Dec 22, 2025");
    expect(chain).not.toContain("including practice");
    expect(grid).toContain("0 / 15");
    expect(grid).toContain("Perfect Grid");
    expect(grid).not.toContain("8 moves or fewer");
    expect(grid).toContain("Today · 0 / 15 moves");
    expect(grid).not.toContain("Perfect Grid, earned");
  });

  it("never advertises retired rules when reopening a saved result", () => {
    const old = ["perfect_grid", "word_hunter"];
    expect(renderToStaticMarkup(<MoveBadges ids={old} />)).toBe("");
    const html = renderToStaticMarkup(<RoundBadges game="grid" awards={[...old, "grid_solo"]} fresh={false} />);
    expect(html).toContain("Freehand");
    expect(html).not.toMatch(/Perfect Grid|Word Hunter|more/);
    expect(renderToStaticMarkup(<RoundBadges game="chain" awards={["triple_threat"]} fresh />)).toBe("");
  });

  it("announces one move once, even when it earns multiple badges", () => {
    expect(renderToStaticMarkup(<MoveBadges ids={[]} />)).toBe("");
    expect(renderToStaticMarkup(<MoveBadges ids={["power_player", "supercharged"]} />))
      .toContain("Unlocked Supercharged +1");
  });

  it("spotlights Diamond once, then identifies reopened receipts without announcing a new unlock", () => {
    const awards = ["first_win", "first_win", "bogus", "perfect_solve", "unassisted"];
    const first = renderToStaticMarkup(<RoundBadges game="chain" awards={awards} fresh />);
    const later = renderToStaticMarkup(<RoundBadges game="chain" awards={awards} fresh={false} />);
    expect(first).toContain("Unlocked · +2 more");
    expect(first.indexOf("Diamond Chain")).toBeLessThan(first.indexOf("First Victory"));
    expect(later).toContain("Earned this round");
    expect(later).not.toContain("Unlocked");
    expect(renderToStaticMarkup(<RoundBadges game="chain" awards={[]} fresh />)).toBe("");
  });
});
