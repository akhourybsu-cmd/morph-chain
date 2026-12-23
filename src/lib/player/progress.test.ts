import { beforeEach, afterEach, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { localData, setPlayerScope } from "../localData";
import { advanceChain, openChain, nextHint } from "../chain/round";
import { puzzleForDay } from "../gameLogic";
import { advanceGrid, openGrid } from "../grid/round";
import { installDictionary } from "../grid/dictionary";
import { recordChain, recordGrid, saveLocal } from "../records";
import { saveChainAchievements } from "../chainAchievements";
import { playerDevice } from "./device";
import { cachedResult, chooseEntry, emptyProgress, fold, snapshot, type Row } from "./progress";

const day = "2026-12-23";
const tomorrow = "2026-12-24";
const later = "2026-12-25";
beforeAll(() => installDictionary(readFileSync(new URL("../../../public/dict/twl06.txt",import.meta.url),"utf8")));
beforeEach(() => { setPlayerScope(""); localStorage.clear(); });
afterEach(() => { setPlayerScope(""); });

function solve(n: 4|5, date=day) {
  const p = puzzleForDay(n,date);
  let r = openChain(p,true,null,1000);
  while (!r.completed) r=advanceChain(p,r,nextHint(p,r),new Date(10000).toISOString());
  return {...r, maxMoves:p.maxMoves, hadWorseMove:false};
}

const initial = (revision=1): Row => ({slot:"initial",revision,data:{initial:emptyProgress(day),at:1}});
const win = (n: 4|5,date: string,revision: number): Row =>
  ({slot:date+":"+n,revision,data:{board:solve(n,date),at:revision}});

describe("Account saves",()=>{
  it("keeps guest progress, accounts, clocks and practice isolated while sharing sound settings",()=>{
    recordChain(puzzleForDay(4,day),solve(4),false);
    const guest=snapshot(day);
    const a=playerDevice("A",()=>{},guest);
    saveLocal("morph.practice.chain.4",{steps:2});
    saveLocal("morph.clock.chain4",{day,time:100});
    saveLocal("morph.sound",false);
    recordChain(puzzleForDay(5,day),solve(5),false);
    expect(snapshot(day).chain.overall.won).toBe(2);
    expect(Object.keys(a.queued()).sort()).toEqual([day+":5","badges","initial"]);
    const b=playerDevice("B",()=>{});
    expect(snapshot(day).chain.overall.won).toBe(0);
    expect(b.queued()).toEqual({});
    expect(localData.getItem("morph.clock.chain4")).toBeNull();
    expect(localData.getItem("morph.practice.chain.4")).toBeNull();
    expect(localData.getItem("morph.sound")).toBe("false");
    setPlayerScope("");
    expect(snapshot(day)).toEqual(guest);
  });

  it("joins plays from two devices by day and length, maintaining one streak and both-length badges",()=>{
    const cache=fold(null,[initial(),win(4,day,2),win(5,day,3)],day);
    const a=cachedResult(cache);
    expect(a.chain.overall).toMatchObject({played:2,won:2,currentStreak:1});
    expect(a.books.chain.both_lengths).toBe(day);
    expect(a.books.chain.double_perfect).toBe(day);
    const next=fold(cache,[win(5,tomorrow,4)],tomorrow);
    expect(cachedResult(next).chain.overall).toMatchObject({won:3,currentStreak:2});
    expect(cachedResult(fold(next,[win(5,tomorrow,4)],tomorrow))).toEqual(cachedResult(next));
  });

  it("rebuilds in order for an older offline finish and preserves a legacy Chain profile",()=>{
    const seed=initial();
    seed.data.initial.chain.overall.won=33;
    seed.data.initial.chain.overall.played=44;
    const rows=[seed,win(4,day,2),win(4,later,3)];
    const cache=fold(null,rows,later);
    expect(cachedResult(cache).chain.overall.currentStreak).toBe(1);
    const late=win(5,tomorrow,4);
    expect(fold(cache,[late],later)).toBeNull();
    const restored=cachedResult(fold(null,[...rows,late],later));
    expect(restored.chain.overall).toMatchObject({played:47,won:36,currentStreak:3,maxStreak:3});
    expect(restored.books.chain.streak_starter).toBe(later);
  });

  it("resumes an imported partial Grid and counts each word, layer, medal and finish once",()=>{
    let r=openGrid(day,null,1);
    for(let i=0;i<4;i++) r=recordGrid(advanceGrid(r,r.route,i+2));
    const seed=initial();
    seed.data.initial=snapshot(day);
    while(!r.isEnded) r=recordGrid(advanceGrid(r,r.route,r.moves+2));
    const complete: Row={slot:day+":grid",revision:2,data:{board:r,at:50}};
    const cache=fold(null,[seed,complete],day);
    for(const c of [cache,fold(cache,[complete],day),fold(cache,[],tomorrow)]) {
      const projected=cachedResult(c);
      expect(projected.grid).toMatchObject({gamesPlayed:1,gamesCompleted:1,totalWordsAllGames:15,
        bestColorScore:r.score,bestColorLayers:r.layers,streakDays:1,medals:snapshot(day).grid.medals});
      expect(projected.books.grid.first_grid_win).toBe(day);
      expect(projected.tiers.total_words).toBe(15);
    }
  });

  it("keeps the first completed daily and permits a deliberate undo of a seen revision",()=>{
    const locked=win(4,day,10);
    const partial: Row={...locked,data:{board:openChain(puzzleForDay(4,day),false),at:200}};
    expect(chooseEntry(locked,partial)).toBeNull();
    const deeper: Row={...locked,data:{board:{...solve(4),won:false,completed:false},at:100}};
    expect(chooseEntry(deeper,{...partial,revision:8})).toBeNull();
    expect(chooseEntry(deeper,partial)).toEqual(partial.data);
    expect(chooseEntry(deeper,locked)).toEqual(locked.data);
  });

  it("queues changes made in flight, retries them after reopening and never queues practice",()=>{
    const device=playerDevice("A",()=>{});
    const cache=fold(null,[initial()],day);
    device.apply({},cache);
    const p=puzzleForDay(4,day);
    const r=openChain(p,true);
    recordChain(p,advanceChain(p,r,nextHint(p,r)),false);
    const sent=device.queued();
    recordChain(p,solve(4),false);
    device.apply(sent,fold(cache,[{...sent[day+":4"],revision:2}],day));
    const retry=playerDevice("A",()=>{}).queued();
    expect(retry[day+":4"].data.board).toMatchObject({completed:true,won:true});
    expect(retry[day+":4"].revision).toBe(2);
    expect(snapshot(day).chain.overall.won).toBe(1);
  });

  it("retains earlier unlock dates and unions badge-only imports from other devices",()=>{
    const remote: Row={slot:"badges",revision:1,data:{at:1,books:{chain:{first_win:day},grid:{first_grid_win:day}}}};
    const device=playerDevice("A",()=>{});
    saveChainAchievements(["first_win","perfect_solve"],tomorrow);
    expect(chooseEntry(remote,device.queued().badges)?.books).toEqual({
      chain:{first_win:day,perfect_solve:tomorrow},grid:{first_grid_win:day},
    });
  });
});

describe("Session recovery",()=>{
  it("keeps Grid hints and their allowance across a sync without spending or hiding a word",()=>{
    const r=recordGrid(advanceGrid(openGrid(day,null,1),openGrid(day,null,1).route,2000));
    const seed=initial();
    seed.data.initial=snapshot(day);
    const hint={...r,hintedAt:r.moves,hintsUsed:1};
    const row={slot:day+":grid",revision:2,data:{at:2100,board:hint}};
    const next=cachedResult(fold(null,[seed,row],day));
    expect(next.board).toMatchObject({moves:1,hintsUsed:1,hintedAt:1});
    expect(next.grid.totalWordsAllGames).toBe(1);
  });

  it("bounds local tile storage without dropping lifetime stats or unsynced boards",()=>{
    const device=playerDevice("A",()=>{});
    for(let n=0;n<40;n++){
      const day=new Date(Date.UTC(2026,11,23+n)).toISOString().slice(0,10);
      const board=openGrid(day,null,1);
      recordGrid(advanceGrid(board,board.route,2000));
    }
    expect(snapshot(day).grid.totalWordsAllGames).toBe(40);
    expect(JSON.parse(localData.getItem("morphGrid_cacheDays"))).toHaveLength(32);
    expect(Object.keys(device.queued()).filter(k=>k.endsWith(":grid"))).toHaveLength(40);
  });
});
