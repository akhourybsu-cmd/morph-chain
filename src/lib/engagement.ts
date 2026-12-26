import { client } from "./player/account";
import { getEasternDateString, getYesterday } from "./dateUtils";
import { localData } from "./localData";
import type { Board } from "./links";
import type { Entry } from "./player/progress";
import type { GameState } from "./storage";
import type { GridGameState } from "./gridStorage";

type Metric = "visit" | "start" | "finish" | "share" | "card" | "return" | "week";
const sources = [
  "challenge",
  "result",
  "story",
  "friends",
  "calendar",
  "duo",
  "weekly",
  "badge",
  "streak",
  "instagram",
  "facebook",
  "reddit",
  "tiktok",
  "youtube",
  "threads",
  "x",
  "pinterest",
  "google",
  "bing",
  "duckduckgo",
  "dledex",
  "dailyguessinggames",
  "dlehunt",
  "krillionverse",
  "other",
  "direct",
];
export function sourceOf(query: string, referrer: string) {
  const params = new URLSearchParams(query);
  const tag = (params.get("src") ?? params.get("utm_source") ?? "").toLowerCase();
  if (sources.includes(tag)) return tag;
  try {
    const host = new URL(referrer).hostname;
    if (["t.co", "twitter.com"].includes(host)) return "x";
    if (host === "youtu.be") return "youtube";
    if (host === "pin.it") return "pinterest";
    if (host === "threads.net" || host.endsWith(".threads.net")) return "threads";
    if (host === "reddit.com" || host.endsWith(".reddit.com")) return "reddit";
    if (host === "morphchaingame.com" || host === "www.morphchaingame.com") return "direct";
    const source = host.split(".").slice(-2, -1)[0];
    return sources.includes(source) ? source : "other";
  } catch {
    return "direct";
  }
}
let source = "direct";
// Only coarse totals. No stored identifiers, raw referrers, invitations or words.
const skipKey = "morph.skipCounts";
export function skipsCounts() {
  try {
    return localStorage.getItem(skipKey) === "true";
  } catch {
    return false;
  }
}
export function setSkipsCounts(skip: boolean) {
  try {
    localStorage.setItem(skipKey, String(skip));
  } catch {
    /* Without storage the choice lasts for this page only. */
  }
}
export function enabled() {
  return (
    client &&
    typeof window !== "undefined" &&
    !skipsCounts() &&
    navigator.doNotTrack !== "1" &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl &&
    ["www.morphchaingame.com", "morphchaingame.com", "morph-games.lovable.app"].includes(location.hostname)
  );
}
export function count(action: Metric, board: Board | "site" = "site") {
  if (!enabled()) return;
  const day = getEasternDateString();
  const id = "morph.count." + action + "." + board;
  try {
    if (action !== "share" && action !== "card" && localStorage.getItem(id) === day) return;
    localStorage.setItem(id, day);
  } catch {
    return;
  }
  void Promise.resolve(client.rpc("morph_count", { channel: source, action, board })).catch(() => {});
}
export function beginVisit() {
  if (!enabled() || location.pathname.startsWith("/admin")) return;
  source = sourceOf(location.search, document.referrer);
  try {
    const today = getEasternDateString();
    const days: string[] = JSON.parse(localStorage.getItem("morph.visits") ?? "[]");
    if (!days.includes(today)) {
      if (days.includes(getYesterday(today))) count("return");
      if (days.includes(new Date(Date.parse(today) - 7 * 86400000).toISOString().slice(0, 10))) count("week");
      localStorage.setItem("morph.visits", JSON.stringify([...days.slice(-7), today]));
    }
    count("visit");
  } catch {
    /* Optional analytics must never block a game. */
  }
}
export type Summary = { day: string; board: Board; score: number; won: boolean; hints: number; hard?: boolean };
export function summaryOf(round: GameState | GridGameState): Summary | null {
  if ("dailySeed" in round)
    return round.isEnded && round.rules === "colors"
      ? { day: round.dailySeed, board: "grid", score: round.score, won: round.isWin, hints: round.hintsUsed ?? 0 }
      : null;
  return round.completed && (round.wordLength === 4 || round.wordLength === 5)
    ? {
        day: round.date,
        board: round.wordLength === 4 ? "4" : "5",
        score: round.moves.length,
        won: round.won,
        hints: round.hintsUsed ?? 0,
        hard: round.hard,
      }
    : null;
}
// A guest who signs up after finishing a puzzle has a one-time import.
// A subsequent dated save has priority if that game was still in progress.
export function syncedResults(rows: { slot: string; data: Entry }[]): Summary[] {
  const initial = rows.find((r) => r.slot === "initial")?.data?.initial;
  const imported = [initial?.four, initial?.five, initial?.board].filter(Boolean).map(summaryOf).filter(Boolean);
  const daily = rows.flatMap(({ data }) => (data?.board ? [summaryOf(data.board)] : [])).filter(Boolean);
  return [...imported, ...daily];
}
const historyKey = "morph.week";
export function lastWeek(day: string) {
  const days = [day];
  while (days.length < 7) days.push(getYesterday(days[days.length - 1]));
  return days;
}
export function recentResults(today: string): Summary[] {
  try {
    const days = lastWeek(today);
    return JSON.parse(localData.getItem(historyKey) ?? "[]").filter((s: Summary) => days.includes(s.day));
  } catch {
    return [];
  }
}
export function keepResult(r: GameState | GridGameState) {
  const item = summaryOf(r);
  if (!item) return;
  const days = lastWeek(item.day);
  const items = recentResults(item.day).filter(
    (s) => days.includes(s.day) && (s.board !== item.board || s.day !== item.day),
  );
  localData.setItem(historyKey, JSON.stringify([...items, item]));
}
