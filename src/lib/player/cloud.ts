import type { SupabaseClient } from "@supabase/supabase-js";
import type { GameStats } from "../storage";
import { chooseEntry, emptyProgress, fold, type Cache, type Queue, type Row } from "./progress";

const TABLE = "morph_player_progress";
const columns = "slot,revision,data";
const pageSize = 100;
export function playerStore(client: SupabaseClient, id: string) {
  async function read(slot: string) {
    const {data,error} = await client.from(TABLE).select(columns).eq("user_id",id).eq("slot",slot).maybeSingle();
    if (error) throw error;
    return data as Row | null;
  }

  async function pull(after: number) {
    const changes: Row[] = [];
    for (;;) {
      const {data,error} = await client.from(TABLE).select(columns).eq("user_id",id)
        .gt("revision",after).order("revision").limit(pageSize);
      if (error) throw error;
      changes.push(...data as Row[]);
      if (data.length < pageSize) return changes;
      after = changes[changes.length-1].revision;
    }
  }

  async function push(row: Row, known?: Row) {
    let remote = known;
    for (let tries=0; tries<4; tries++) {
      const data = chooseEntry(remote,row);
      if (!data) return;
      const request = remote
        ? client.from(TABLE).update({data}).eq("user_id",id).eq("slot",row.slot).eq("revision",remote.revision)
        : client.from(TABLE).insert({user_id:id,slot:row.slot,data});
      const result = await request.select("revision").maybeSingle();
      if (result.data) return;
      if (result.error && result.error.code !== "23505") throw result.error;
      remote = await read(row.slot);
    }
    throw Error("Progress changed during sync");
  }

  return async function sync(cache: Cache | null, queued: Queue, day: string) {
    if (!cache && !queued.initial && !await read("initial")) {
      // Older accounts can have Chain-only totals. Never write back to the
      // original table, and never overwrite a newer save with these totals.
      const {data,error} = await client.from("user_stats").select("stats").eq("user_id",id).maybeSingle();
      if (error) throw error;
      await push({slot:"initial",revision:0,data:{initial:emptyProgress(day,data?.stats as GameStats),at:0}});
    }
    if (queued.initial) await push(queued.initial);
    for (const row of Object.values(queued)) {
      if (row.slot !== "initial") await push(row,cache?.rows[row.slot]);
    }
    const changes = await pull(cache?.cursor ?? 0);
    const next = fold(cache, changes, day) ?? fold(null,await pull(0),day);
    if (!next) throw Error("Invalid checkpoint");
    return next;
  };
}
