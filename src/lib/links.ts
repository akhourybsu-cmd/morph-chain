import { validDay } from "./awardStore";
import { getDailySequenceNumber } from "./dateUtils";

import { origin } from "./searchPages";
export const publicSite = origin;
export const supportIssues = "https://github.com/akhourybsu-cmd/morph-chain/issues";
export const launch = "2025-10-06";
export const edition = (day: string) => getDailySequenceNumber(launch, day);
export const dayLabel = (day: string) =>
  new Date(day + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
export type Board = "4" | "5" | "grid";
export const boardPath = (board: Board) =>
  board === "grid" ? "/grid" : board === "5" ? "/chain?length=5" : "/chain";
export function shareUrl(game: "chain" | "grid", length?: number) {
  return publicSite + boardPath(game === "grid" ? "grid" : length === 5 ? "5" : "4");
}
export function datedPath(board: Board, day: string, score?: number, hard?: boolean) {
  const url = new URL(boardPath(board), publicSite);
  url.searchParams.set("day", day);
  if (score !== undefined) url.searchParams.set("beat", String(score));
  if (hard && board !== "grid") url.searchParams.set("hard", "1");
  return url.pathname + url.search;
}
export function parseRound(params: URLSearchParams, today: string, board: Board) {
  const raw = params.get("day");
  const dated = !params.has("mode") && validDay(raw) && raw >= launch && raw <= today;
  const day = dated ? raw : today;
  const score = params.get("beat");
  const value = Number(score);
  const target =
    dated && /^[1-9]\d{0,3}$/.test(score ?? "") && value <= (board === "grid" ? 1000 : 20) ? value : undefined;
  return { day, past: day < today, target, hard: dated && board !== "grid" && params.get("hard") === "1" };
}

export function compareScore(board: Board, target: number, result: number) {
  const diff = (result - target) * (board === "grid" ? 1 : -1);
  const unit = board === "grid" ? "point" : "move";
  return diff === 0
    ? "You matched your friend!"
    : (diff > 0 ? "You beat your friend by " : "Your friend led by ") +
        Math.abs(diff) +
        " " +
        unit +
        (Math.abs(diff) === 1 ? "" : "s") +
        ".";
}

// Leave sessions and on-device guest saves accessible on the original host.
// Only first-time public visits can be moved safely, never recovery links.
export function directNewVisitors() {
  if (
    !["morphchaingame.com", "morph-games.lovable.app"].includes(location.hostname) ||
    location.hash ||
    !/^\/(chain|grid|how-to-play|strategy|archive|support|privacy|share)?\/?$/.test(location.pathname)
  )
    return;
  if (
    Array.from(new URLSearchParams(location.search).keys()).some(
      (k) =>
        !["day", "length", "beat", "hard", "mode", "src", "utm_source", "utm_medium", "utm_campaign"].includes(k),
    )
  )
    return;
  try {
    if (localStorage.length === 0 && !document.referrer.startsWith(publicSite + "/")) {
      location.replace(publicSite + location.pathname + location.search);
      return true;
    }
  } catch {
    /* Restricted storage. Keep this tab on the original site. */
  }
}
