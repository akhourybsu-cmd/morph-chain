import { client } from "./player/account";
import { colorMedal, medalOrder } from "./grid/colors";
import type { Board } from "./links";

export type GameFilter = "all" | "chain" | "grid";
export type Summary = {
  players: number; newPlayers: number; attempts: number; finished: number; won: number; bestRoute: number;
  hinted: number; hard: number; signedIn: number; undone: number; rejected: number; unknownWords: number;
  moves: number | null; score: number | null; seconds: number | null;
  opened: number; openedPlayed: number; openedFinished: number;
};
export type Report = {
  today: string; from: string; since: string | null;
  current: Summary; previous: Summary | null; boards: Record<Board, Summary>;
  days: { day: string; chain: number; grid: number; players: number }[];
  modes: { mode: string; attempts: number; finished: number }[];
  devices: { device: string; attempts: number; finished: number }[];
  chainResults: { board: Board; over: number; n: number }[];
  gridScores: { score: number; n: number }[];
  stops: { game: "chain" | "grid"; moves: number; n: number }[];
  hours: { dow: number; hour: number; n: number }[];
  puzzles: {
    day: string; board: Board; attempts: number; finished: number; won: number; moves: number | null; best: number | null;
    score: number | null; hinted: number; seconds: number | null;
  }[];
  returning: { nextOf: number; next: number; weekOf: number; week: number };
  visits: number; shares: number; sources: { source: string; visits: number }[];
  recent: {
    at: string; board: Board; mode: string; day: string | null; moves: number; won: boolean; finished: boolean;
    score: number | null; best: number | null; seconds: number | null; hints: number; rejected: number; hard: boolean;
    device: string; fresh: boolean;
  }[];
  history: { month: string; game: "chain" | "grid"; games: number; players: number | null; finished: number }[];
};

export async function isAdmin(id: string) {
  const { data } = await client.from("user_roles").select("role").eq("user_id", id).eq("role", "admin").maybeSingle();
  return !!data;
}

export class NotAdmin extends Error {}
export async function loadReport(days: number, game: GameFilter): Promise<Report> {
  const { data, error } = await client.rpc("morph_play_report", { p_days: days, p_game: game });
  if (error?.code === "42501") throw new NotAdmin();
  if (error) throw error;
  return data as Report;
}

export const percent = (part: number, whole: number) => whole ? Math.round((100 * part) / whole) + "%" : "–";
export const each = (total: number, count: number) => count ? (total / count).toFixed(1).replace(/\.0$/, "") : "–";
export function duration(seconds: number | null) {
  if (seconds === null || seconds === undefined) return "–";
  if (seconds < 60) return seconds + "s";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m " + String(seconds % 60).padStart(2, "0") + "s";
  return Math.floor(seconds / 3600) + "h " + Math.floor((seconds % 3600) / 60) + "m";
}
// Without an earlier period there is nothing honest to compare with.
export function change(now: number, before?: number) {
  if (!before) return null;
  const diff = Math.round((100 * (now - before)) / before);
  return { up: diff > 0, flat: diff === 0, text: (diff > 0 ? "+" : diff < 0 ? "−" : "") + Math.abs(diff) + "%" };
}

export type Bucket = { label: string; n: number };
export function chainOutcomes(report: Report, board: "4" | "5"): Bucket[] {
  const { attempts, finished, won } = report.boards[board];
  const wins = report.chainResults.filter(r => r.board === board);
  const over = (test: (n: number) => boolean) => wins.filter(r => test(r.over)).reduce((sum, r) => sum + r.n, 0);
  return [
    { label: "Best route", n: over(n => n === 0) },
    { label: "1 move over", n: over(n => n === 1) },
    { label: "2 moves over", n: over(n => n === 2) },
    { label: "3 or more over", n: over(n => n >= 3) },
    { label: "Out of moves", n: finished - won },
    { label: "Didn’t finish", n: attempts - finished },
  ];
}
export function gridOutcomes(report: Report): Bucket[] {
  const { attempts, finished } = report.boards.grid;
  const names = [...medalOrder].reverse();
  return [
    ...names.map(name => ({
      label: name[0].toUpperCase() + name.slice(1),
      n: report.gridScores.filter(s => colorMedal(s.score) === name).reduce((sum, s) => sum + s.n, 0),
    })),
    { label: "Didn’t finish", n: attempts - finished },
  ];
}
