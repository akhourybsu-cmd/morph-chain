// npm run audit:calendar — exhaustive release check with the real dictionaries,
// legal-move validators, hint routes and evolving Grid scoring.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculateDistance, distancesTo, NEXT_EDITION, puzzleForDay } from "../src/lib/gameLogic";
import { advanceChain, openChain } from "../src/lib/chain/round";
import { chainRoute } from "../src/lib/chain/route";
import { advanceGrid, openGrid } from "../src/lib/grid/round";
import { colorMove, COLOR_MOVES } from "../src/lib/grid/colors";
import { installDictionary } from "../src/lib/grid/dictionary";

const date = (i: number) => new Date(Date.UTC(2025,9,6+i)).toISOString().slice(0,10);
const end = NEXT_EDITION+10000;
installDictionary(readFileSync("public/dict/twl06.txt","utf8"));
const layouts = new Set<string>();
for (let i=0; i<end; i++) {
  const day = date(i);
  let state = openGrid(day,null,1);
  const layout = state.grid.flat().map(t => t.char).join("");
  assert(!layouts.has(layout), "Duplicate Grid " + day);
  layouts.add(layout);
  if (i<NEXT_EDITION) continue;
  for (let move=1; move<=COLOR_MOVES; move++) {
    const preview = colorMove(state.grid.flat(), state.route);
    const step = advanceGrid(state, state.route, move*1000);
    assert(step && step.next.score === state.score + preview.total, "Invalid Grid move " + day);
    state = step.next;
    if (move===7) state = openGrid(day, JSON.parse(JSON.stringify(state)));
  }
  assert(state.isWin && state.isEnded && new Set(state.submittedWords.map(w=>w.word)).size===COLOR_MOVES, day);
}
console.log(layouts.size, "distinct starting boards and 150,000 accepted Grid moves through",date(end-1));

for (const length of [4,5] as const) {
  const pairs = new Set<string>();
  const last = new Map<string,number>();
  for (let i=0; i<end; i++) {
    const day = date(i);
    const p = puzzleForDay(length,day);
    const key = [p.startWord,p.goalWord].sort().join("/");
    assert(p.puzzleIndex===i);
    if (i>=NEXT_EDITION) {
      assert(!pairs.has(key), "Duplicate pair " + day);
      for (const word of [p.startWord,p.goalWord]) assert(i-(last.get(word)??-100)>27,word+" "+day);
      assert.equal(calculateDistance(p.startWord,p.goalWord),p.minDistance);
      assert.equal(distancesTo(p.goalWord,new Set(),true).get(p.startWord),p.minDistance);
      for (const hard of [true,false]) {
        const path = chainRoute(p,[p.startWord],hard);
        let round = openChain(p,hard);
        assert(path && path.length===round.baseline && path.length<=p.maxMoves, day);
        for (const word of path) round = advanceChain(p,round,word)!;
        assert(round?.won && round.completed, "Unsolvable " + day);
      }
    }
    pairs.add(key);
    last.set(p.startWord,i);
    last.set(p.goalWord,i);
    if ((i+1-NEXT_EDITION)%2000===0) console.log(length,day,"passed");
  }
  assert.equal(pairs.size,10400);
}
