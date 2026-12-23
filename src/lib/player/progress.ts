import { localData, withProgress } from "../localData";
import { validDay, mergeBook, type AwardBook } from "../awardStore";
import { collection, catalogs, recoverAwards } from "../collection";
import { loadStats, loadGameState, type GameState, type GameStats } from "../storage";
import { cacheGridBoard, loadGridStats, loadGridGameState, type GridGameState, type GridStats } from "../gridStorage";
import { loadTieredProgress, type TieredProgress } from "../gridAchievements";
import { gridSnapshot } from "../grid/snapshot";
import { recordChain, recordGridBoard } from "../records";
import type { ChainRound } from "../chain/round";
import type { ChainPuzzle } from "../gameLogic";

export type Books = { chain: AwardBook; grid: AwardBook };
export type Snapshot = {
  chain: GameStats; grid: GridStats; tiers: TieredProgress; books: Books;
  four: GameState | null; five: GameState | null; board: GridGameState | null;
};
export type Entry = { board?: GameState | GridGameState; initial?: Snapshot; books?: Books; at: number };
export type Row = { slot: string; data: Entry; revision: number };
export type Cache = { day: string; cursor: number; base: Snapshot; rows: Record<string,Row> };
export type Queue = Record<string,Row>;

export const books = (): Books => ({ chain: collection("chain"), grid: collection("grid") });
export function snapshot(day: string): Snapshot {
  return {
    chain: loadStats(), grid: loadGridStats(), tiers: loadTieredProgress(), books: books(),
    four: loadGameState(4), five: loadGameState(5), board: loadGridGameState(day),
  };
}

export function emptyProgress(day: string, legacy?: GameStats) {
  return withProgress(new Map(), () => {
    if (legacy) localData.setItem("morphchain_stats",JSON.stringify(legacy));
    recoverAwards(day);
    return snapshot(day);
  });
}

export function hasPlay(s: Snapshot) {
  return !!(s.four || s.five || s.board || s.chain.overall.played || s.grid.gamesPlayed ||
    Object.keys(s.books.chain).length || Object.keys(s.books.grid).length);
}

function write(key: string, value: unknown) {
  if (!value) {
    if (localData.getItem(key) !== null) localData.removeItem(key);
    return;
  }
  const encoded = JSON.stringify(value);
  if (localData.getItem(key) !== encoded) localData.setItem(key,encoded);
}

export function restore(s: Snapshot, day: string) {
  write("morphchain_stats", s.chain);
  write("morphGrid_stats", s.grid);
  write("grid_tiered_progress", s.tiers);
  write("morphchain_state_4",s.four);
  write("morphchain_state_5",s.five);
  if (s.board?.dailySeed === day) cacheGridBoard(s.board);
  else write("morphGrid_gameState_" + day,null);
  for (const game of ["chain","grid"] as const) mergeBook(game,catalogs[game],s.books[game]);
}

function apply(row: Row) {
  const {slot, data} = row;
  if (data.books) {
    for (const game of ["chain","grid"] as const) mergeBook(game,catalogs[game],data.books[game]);
    return;
  }
  const state = data.board;
  if (!state) return;
  if ("dailySeed" in state) {
    const facts = gridSnapshot(state,state.dailySeed);
    if (!validDay(state.dailySeed) || slot !== state.dailySeed + ":grid" || !facts) throw Error("Invalid Grid save");
    recordGridBoard({ ...state, score:facts.score, layers:facts.layers, isWin:facts.won });
    return;
  }
  if (!validDay(state.date) || (state.wordLength !== 4 && state.wordLength !== 5) ||
      slot !== state.date + ":" + state.wordLength || !Array.isArray(state.moves)) throw Error("Invalid Chain save");
  const puzzle: ChainPuzzle = { wordLength: state.wordLength, date: state.date, puzzleIndex: state.puzzleIndex,
    startWord: state.moves[0]?.from, goalWord: state.goal, minDistance: state.baseline, maxMoves: state.maxMoves };
  recordChain(puzzle, state as ChainRound, state.hadWorseMove);
}

// Preserve play order across the two Chain lengths, including Hard mode
// streaks. A player may finish days out of order on disconnected devices.
function project(base: Snapshot, rows: Row[], day: string): Snapshot {
  return withProgress(new Map(), () => {
    restore(base, day);
    if (base.board && base.board.dailySeed !== day) write("morphGrid_gameState_" + base.board.dailySeed,base.board);
    rows.sort((a,b) => a.slot.slice(0,10).localeCompare(b.slot.slice(0,10)) ||
      a.data.at-b.data.at || a.slot.localeCompare(b.slot)).forEach(apply);
    recoverAwards(day);
    return snapshot(day);
  });
}

export function cachedResult(cache: Cache) {
  return project(cache.base,Object.values(cache.rows),cache.day);
}

// The database retains dated rows. Fold older days once into a small device
// checkpoint. A late save before this checkpoint forces a chronological replay.
export function fold(cache: Cache | null, changes: Row[], day: string): Cache | null {
  if (cache && (day < cache.day || changes.some(r => r.slot === "initial" || r.slot.slice(0,10) < cache.day))) return null;
  const rows = { ...cache?.rows };
  let cursor = cache?.cursor ?? 0;
  let base = cache?.base;
  for (const row of changes) {
    cursor = Math.max(cursor,row.revision);
    if (row.slot === "initial") base = row.data.initial;
    else rows[row.slot] = row;
  }
  if (!base) throw Error("Missing initial progress");
  if (!cache || cache.day !== day) {
    const earlier = Object.values(rows).filter(r => r.slot !== "badges" && r.slot.slice(0,10) < day);
    base = project(base,earlier,day);
    for (const row of earlier) delete rows[row.slot];
  }
  return { base, rows, cursor, day };
}

function mergeBooks(a: Books, b: Books) {
  return withProgress(new Map(), () => {
    for (const game of ["chain","grid"] as const) {
      mergeBook(game,catalogs[game],a[game]);
      mergeBook(game,catalogs[game],b[game]);
    }
    return books();
  });
}

function strength(e: Entry) {
  const b=e.board;
  if (!b) return 0;
  if ("dailySeed" in b) return b.isEnded ? Infinity : b.moves*10 + (b.hintsUsed ?? 0);
  return b.completed ? Infinity : b.moves.length*10 + (b.hintsUsed ?? 0) + (b.revealsUsed ?? 0);
}

export function chooseEntry(remote: Row | undefined, pending: Row): Entry | null {
  if (!remote) return pending.data;
  if (pending.slot === "initial") return null;
  if (pending.slot === "badges") return { at:pending.data.at, books:mergeBooks(remote.data.books,pending.data.books) };
  // The first banked result is final. For a conflict, a farther board wins.
  // An intentional undo can replace the version actually seen by its player.
  const old = strength(remote.data), next = strength(pending.data);
  if (old === Infinity) return null;
  if (pending.revision !== remote.revision &&
      (old > next || (old === next && remote.data.at >= pending.data.at))) return null;
  return pending.data;
}
