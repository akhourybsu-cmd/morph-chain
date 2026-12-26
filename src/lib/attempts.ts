import { currentAccount } from "./player/account";
import { getEasternDateString } from "./dateUtils";
import { enabled } from "./engagement";
import { loadGridStats } from "./gridStorage";
import { loadStats } from "./storage";
import type { Board } from "./links";

// One record per board opened, for the admin console. It carries no account,
// player or device identifier and no words. Distinct and returning players are
// worked out from the dates this browser remembers about its own last play.
export type AttemptMode = "daily" | "practice" | "archive" | "replay";
export type PlayBook = { first?: string | null; any?: string; chain?: string; grid?: string; "4"?: string; "5"?: string };
export type PlayDates = { prevAny: string | null; prevGame: string | null; prevBoard: string | null; firstDay: string | null };

const latest = (...days: (string | null | undefined)[]) => days.filter(Boolean).sort().pop();

// Someone who played before this record existed is not a new player. Their
// first day is unknown (null), so return rates leave them out.
export function seedBook(chain4?: string | null, chain5?: string | null, chain?: string | null, grid?: string | null): PlayBook {
  const anyChain = latest(chain4, chain5, chain);
  const any = latest(anyChain, grid);
  return any ? { first: null, any, chain: anyChain, grid: grid ?? undefined, "4": chain4 ?? undefined, "5": chain5 ?? undefined } : {};
}

export function notePlay(book: PlayBook, day: string, board: Board): { dates: PlayDates; book: PlayBook } {
  const game = board === "grid" ? "grid" : "chain";
  const first = book.first === undefined ? day : book.first;
  return {
    dates: { prevAny: book.any ?? null, prevGame: book[game] ?? null, prevBoard: book[board] ?? null, firstDay: first },
    book: { ...book, first, any: day, [game]: day, [board]: day },
  };
}

type Facts = {
  moves: number; finished?: boolean; won?: boolean; score?: number; best?: number;
  hints?: number; reveals?: number; hard?: boolean;
};
type Slot = {
  id: string; rev: number; puzzle: string; started?: number;
  facts: Facts & Partial<PlayDates> & { played?: boolean; seconds?: number; undos: number; rejected: number; unknown: number };
};
type Start = {
  board: Board; mode: AttemptMode; day: string; puzzle: string | number; started?: number; done: boolean; facts: Facts;
};

const bookKey = "morph.plays";
const read = <T>(key: string): T | null => {
  try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; }
};
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Counting never blocks play. */ }
}

function device() {
  if (!matchMedia("(pointer: coarse)").matches) return "desktop";
  return Math.min(screen.width, screen.height) < 600 ? "phone" : "tablet";
}

// A reload carries on with the same attempt. A finished one is never reopened.
export function continues(slot: Pick<Slot, "puzzle" | "started" | "facts"> | null, next: Pick<Start, "mode" | "started"> & { puzzle: string }) {
  return !!slot && slot.puzzle === next.puzzle && !slot.facts.finished &&
    (next.mode === "daily" || !slot.facts.moves || slot.started === next.started);
}

const idle = { open: () => () => {}, update: (_facts: Facts, _started?: number) => {}, reject: (_reason: string) => {} };

export function trackAttempt({ board, mode, day, puzzle, started, done, facts }: Start): typeof idle {
  if (done || !enabled() || typeof crypto.randomUUID !== "function") return idle;
  const key = "morph.attempt." + mode + "." + board;
  const saved = read<Slot>(key);
  const resumed = continues(saved, { mode, puzzle: String(puzzle), started });
  const slot: Slot = resumed ? saved : {
    id: crypto.randomUUID(), rev: 0, puzzle: String(puzzle), started, facts: { ...facts, undos: 0, rejected: 0, unknown: 0 },
  };
  if (!read(bookKey)) {
    const { byLength, lastPlayedDate } = loadStats();
    write(bookKey, seedBook(byLength[4]?.lastPlayedDate, byLength[5]?.lastPlayedDate, lastPlayedDate, loadGridStats().lastPlayedDate));
  }
  let dirty = !resumed;

  function send() {
    if (!dirty || !enabled()) return;
    dirty = false;
    slot.rev++;
    write(key, slot);
    void fetch(import.meta.env.VITE_SUPABASE_URL + "/rest/v1/rpc/morph_log", {
      // Survives the tab closing, which is when most unfinished games end.
      method: "POST", keepalive: true,
      headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p: {
        ...slot.facts, id: slot.id, rev: slot.rev, board, mode, puzzleDay: mode === "practice" ? null : day,
        device: device(), signedIn: !!currentAccount().user,
      } }),
    }).catch(() => {});
  }
  function begin() {
    if (slot.facts.played || !slot.facts.moves) return false;
    const { dates, book } = notePlay(read<PlayBook>(bookKey) ?? {}, getEasternDateString(), board);
    write(bookKey, book);
    Object.assign(slot.facts, dates, { played: true });
    return true;
  }
  function change(patch: Partial<Slot["facts"]>) {
    Object.assign(slot.facts, patch);
    dirty = true;
    write(key, slot);
  }

  return {
    open() {
      begin();
      send();
      const hide = () => { if (document.hidden) send(); };
      document.addEventListener("visibilitychange", hide);
      window.addEventListener("pagehide", send);
      return () => {
        document.removeEventListener("visibilitychange", hide);
        window.removeEventListener("pagehide", send);
        send();
      };
    },
    update(next, clock) {
      slot.started = clock ?? slot.started;
      change({
        ...next,
        undos: slot.facts.undos + Number(next.moves < slot.facts.moves),
        seconds: clock ? Math.max(0, Math.round((Date.now() - clock) / 1000)) : undefined,
      });
      if (begin() || next.finished) send();
    },
    reject(reason) {
      change({ rejected: slot.facts.rejected + 1, unknown: slot.facts.unknown + Number(/dictionary/.test(reason)) });
    },
  };
}
