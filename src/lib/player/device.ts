import { localData, setPlayerScope } from "../localData";
import { getEasternDateString } from "../dateUtils";
import { readLocal, saveLocal } from "../records";
import { validDay } from "../awardStore";
import { books, cachedResult, restore, snapshot, type Cache, type Entry, type Queue, type Snapshot } from "./progress";

const queueKey = "sync.pending";
const cacheKey = "sync.checkpoint";
export const pendingKey = queueKey;

// Postgres JSONB can reorder fields. A reorder must not interrupt typing,
// re-open the results dialog, or discard a partially traced word.
const stable = (obj: unknown) => JSON.stringify(obj, (_,v) =>
  v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);

export function playerDevice(id: string, dirty: () => void, fromGuest?: Snapshot) {
  let writing = false;
  const queued = () => readLocal<Queue>(queueKey) ?? {};
  const checkpoint = () => readLocal<Cache>(cacheKey);
  function enqueue(slot: string, data: Entry) {
    const queue = queued();
    const revision = checkpoint()?.rows[slot]?.revision ?? 0;
    queue[slot] = {slot,revision,data};
    saveLocal(queueKey, queue);
    dirty();
  }
  function changed(key: string, value: string) {
    if (writing) return;
    if (/^(chain|grid)_achievements_dates$/.test(key)) {
      enqueue("badges",{books:books(),at:Date.now()});
    } else if (/^morphchain_state_[45]$/.test(key) || key.startsWith("morphGrid_gameState_")) {
      const board = JSON.parse(value);
      const day = board.dailySeed ?? board.date;
      if (validDay(day)) enqueue(day + ":" + (board.wordLength ?? "grid"), {board,at:Date.now()});
    }
  }

  setPlayerScope(id,changed);
  if (fromGuest && !checkpoint() && !queued().initial) {
    enqueue("initial",{initial:fromGuest,at:Date.now()});
    writing = true;
    try { restore(fromGuest,getEasternDateString()); }
    finally { writing = false; }
  }

  return {
    queued, checkpoint,
    apply(sent: Queue, cache: Cache) {
      // A tap or another tab may have added moves while the request was in
      // flight. Do not acknowledge those until their own write succeeds.
      if ((checkpoint()?.cursor ?? 0) > cache.cursor) return false;
      const queue = queued();
      for (const [slot,row] of Object.entries(sent)) {
        if (stable(queue[slot]) === stable(row)) delete queue[slot];
        else if (queue[slot] && cache.rows[slot]) queue[slot].revision = cache.rows[slot].revision;
      }
      saveLocal(cacheKey,cache);
      if (Object.keys(queue).length) {
        saveLocal(queueKey,queue);
        return false;
      }
      const next = cachedResult(cache);
      const prev = snapshot(cache.day);
      // A badge reconciliation or timestamp correction must not dismiss a
      // selected path, particularly when the first hint just reached the cloud.
      const play = (s: Snapshot) => [s.four, s.five, s.board].map(board => {
        if (!board) return null;
        if ("dailySeed" in board) return [board.moves, board.grid, board.hintedAt, board.hintsUsed, board.submittedWords];
        return [board.date, board.hard, board.moves, board.hintedAt, board.revealedAt, board.hintsUsed, board.revealsUsed, board.helpByPath];
      });
      const boardChanged = stable(play(next)) !== stable(play(prev));
      writing = true;
      try {
        if (stable(next) !== stable(prev)) restore(next,cache.day);
        localData.removeItem(queueKey);
      } finally { writing = false; }
      return boardChanged;
    },
  };
}
