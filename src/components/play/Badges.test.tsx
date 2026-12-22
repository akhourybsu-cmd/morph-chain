import { beforeEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { saveChainAchievements } from "@/lib/chainAchievements";
import { saveGridAchievements } from "@/lib/gridAchievements";
import { badgeBackup, importBadges } from "@/lib/collection";
import { loadStats } from "@/lib/storage";
import { BadgeShelf, RoundBadges, SaveStatus } from "./Badges";

describe("Badge displays", () => {
  beforeEach(() => localStorage.clear());

  it("starts with the first win, a twelve-badge page and a clear save location", () => {
    const shelf = renderToStaticMarkup(<BadgeShelf game="chain" stats={loadStats()} streak={0} />);
    expect(shelf).toContain("0 / 47");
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
    expect(chain).toContain("2 / 47");
    expect(chain).toContain("Diamond Chain, earned");
    expect(chain).toContain("Earned Dec 22, 2026");
    expect(grid).toContain("1 / 14");
    expect(grid).toContain("Corner Conqueror, earned");
    expect(grid).not.toContain("Dec 22");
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
