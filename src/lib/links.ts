import { validDay } from "./awardStore";
import { getDailySequenceNumber } from "./dateUtils";

import { COLOR_MOVES, LAYER_BONUS } from "./grid/colors";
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
  // Each word needs four tiles. A turn can advance all 25 tiles plus at most two lightning steps.
  const maxSteps = COLOR_MOVES * (25 + 2);
  const possible = board === "grid"
    ? value >= COLOR_MOVES * 4 && value <= maxSteps + Math.floor(maxSteps / 25) * LAYER_BONUS
    : value <= 20; // The Chain board also checks the actual route and move limit.
  const target = dated && /^[1-9]\d{0,3}$/.test(score ?? "") && possible ? value : undefined;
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
// The custom domain forwards between its www and bare forms on its own. Sending
// visitors from one to the other here reloads the page forever, so only the
// old lovable.app address is ever moved.
export const forwardsVisitors = (hostname: string) =>
  hostname === "morph-games.lovable.app" && hostname !== new URL(publicSite).hostname;
export function directNewVisitors() {
  if (
    !forwardsVisitors(location.hostname) ||
    location.hash ||
    !/^\/(chain|grid|kids|how-to-play|strategy|archive|support|privacy|share)?\/?$/.test(location.pathname)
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
