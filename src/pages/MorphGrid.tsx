import { playerKey } from "@/lib/localData";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, Check, ChevronRight, Eraser, Lightbulb, List, Medal, RotateCcw, Sparkles, Zap } from "lucide-react";
import { Modal, NextDaily, Result, RoundTitle, Rules, type PlayProps } from "@/components/play/Club";
import { MoveBadges } from "@/components/play/Badges";
import { ColorScale } from "@/components/play/ColorScale";
import { colorMedal, colorMove, colorProgress, LAYER_BONUS, medalOrder, medalScores, shade } from "@/lib/grid/colors";
import { loadDictionary, isDictionaryLoaded } from "@/lib/grid/dictionary";
import { hintSound } from "@/lib/gameAudio";
import { playBacktrack, playInvalidMove, playTileSelect, playWordSubmit } from "@/lib/grid/audioManager";
import { playWin, playLose } from "@/lib/chain/audioManager";
import { trackAttempt } from "@/lib/attempts";
import { count, keepResult } from "@/lib/engagement";
import { edition, parseRound, shareUrl } from "@/lib/links";
import { crossedTiles, traceTile, type GridPoint } from "@/lib/grid/trace";
import { advanceGrid, gridLimit, gridError, openGrid, wordOn, type GridRound } from "@/lib/grid/round";
import { loadGridGameState, loadGridStats, saveGridGameState, type GridGameState } from "@/lib/gridStorage";
import { getMedalForMoves, MEDAL_CONFIGS } from "@/lib/gridAchievements";
import { roundClock } from "@/lib/roundClock";
import { readLocal, recordGrid, saveLocal } from "@/lib/records";

const replayKey = "morph.replay.grid";
const practiceKey = "morph.practice.grid";
const newSeed = () => "practice-" + Date.now() + "-" + Math.random();

export default function GridPage(props: PlayProps) {
  const [params, setParams] = useSearchParams();
  const {day,past,target}=parseRound(params,props.day,"grid");
  const daily = params.get("mode") === "replay" ? loadGridGameState(props.day) : null;
  const replay = daily?.rules === "colors" && daily.isEnded;
  const practice = past || params.get("mode") === "practice" || replay;
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    function refresh(event: StorageEvent) {
      if (!practice && event.key === playerKey("morphGrid_gameState_" + props.day)) setRevision(v => v + 1);
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [practice, props.day]);
  const [ready, setReady] = useState(isDictionaryLoaded);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!ready && !failed) loadDictionary().then(() => setReady(true)).catch(() => setFailed(true));
  }, [ready, failed]);

  function change(free: boolean) {
    setParams(free ? { mode: "practice" } : {}, { replace: true });
  }
  function shuffle() {
    saveLocal(practiceKey, openGrid(newSeed()));
    setRevision(v => v + 1);
    change(true);
  }
  function retry() {
    if(past){saveLocal("morph.archive.grid",null);setRevision(v=>v+1);return;}
    saveLocal(replayKey, openGrid(props.day));
    setRevision(v => v + 1);
    setParams({ mode: "replay" }, { replace: true });
  }
  if (!ready) return <main className="loading" role="status">{failed ? <>
    The Grid dictionary couldn’t load. Your saved board is safe.
    <button className="subtle" onClick={() => setFailed(false)}>Try again</button>
  </> : "Shuffling letters…"}</main>;
  return <GridBoard {...props} day={day} number={edition(day)} past={past} friend={target} key={[day,past,practice, replay, revision].join("-")} practice={practice}
    change={change} shuffle={shuffle} retry={retry} dailyScore={replay ? daily.score : undefined} />;
}

const playFacts = (r: GridRound) => ({
  moves: r.moves, finished: r.isEnded, won: r.isWin, score: r.rules === "colors" ? r.score : undefined, hints: r.hintsUsed,
});

function GridBoard({ day, number, past, friend, sound, help, practice, change, shuffle, retry, dailyScore }: PlayProps & {
  past:boolean; friend?:number; practice: boolean; change: (practice: boolean) => void; shuffle: () => void; retry: () => void; dailyScore?: number;
}) {
  const replay = dailyScore !== undefined;
  const key = past ? "morph.archive.grid" : replay ? replayKey : practiceKey;
  const [personalBest, setPersonalBest] = useState(() => loadGridStats().bestColorScore);
  const [classicHelp, setClassicHelp] = useState(false);
  const [round, setRound] = useState(() => {
    // Only a daily already in progress may finish under its original rules.
    const stored = practice ? readLocal<GridGameState>(key) : loadGridGameState(day);
    const saved = stored?.rules === "colors" || (!practice && (stored?.moves || stored?.hintsUsed)) ? stored : null;
    return openGrid(practice && !replay && !past ? saved?.dailySeed ?? newSeed() : day, saved);
  });
  const [clock] = useState(() => roundClock(round, round.moves, practice ? undefined : { day, board: "grid" }));
  const [attempt] = useState(() => trackAttempt({
    board: "grid", mode: past ? "archive" : replay ? "replay" : practice ? "practice" : "daily",
    day, puzzle: round.dailySeed, started: round.startTime, done: round.isEnded, facts: playFacts(round),
  }));
  useEffect(() => attempt.open(), [attempt]);
  const [result, setResult] = useState(round.isEnded);
  const [fresh, setFresh] = useState(false);
  const [unlocked, setUnlocked] = useState<string[]>([]);
  const [showWords, setShowWords] = useState(false);
  useEffect(() => {
    if (practice) saveLocal(key, round);
  }, [practice, key, round]);
  const [path, renderPath] = useState<number[]>([]);
  const livePath = useRef<number[]>([]);
  function setPath(next: number[]) {
    livePath.current = next;
    renderPath(next);
  }
  const [bonus, setBonus] = useState<number[]>([]);
  const [scored, setScored] = useState<number[]>([]);
  const [error, setError] = useState("");
  const pointer = useRef<{ id: number; point: GridPoint | null; last: number; tapTip: boolean } | null>(null);
  const { grid, score, submittedWords, isWin, isEnded, purpleCount, moves, hintsUsed } = round;
  const tiles = grid.flat();
  const last = submittedWords[moves - 1];
  const colors = round.rules === "colors";
  const limit = gridLimit(round.rules);
  const left = limit - moves;
  const word = wordOn(grid, path);
  const hinted = round.hintedAt === moves;
  const { layers, filled } = colorProgress(tiles.map(t => t.progress));
  const preview = colors && path.length >= 4 && !gridError(round, path) ? colorMove(tiles, path) : null;
  const boosts = preview && [
    preview.bonus.length ? "+" + preview.bonus.length + " extra" : "",
    preview.power.length ? "+" + preview.power.length + " lightning" : "",
    preview.layerPoints ? "+" + preview.layerPoints + " layer" : "",
  ].filter(Boolean).join(" · ");
  const medalType = colors ? colorMedal(score) : getMedalForMoves(moves, isWin);
  const medal = MEDAL_CONFIGS[medalType].label;
  const target = medalOrder.find(name => medalScores[name] > score);
  const cascade = Math.min(3, word.length - 4, tiles.filter((t, p) => !path.includes(p) && t.progress < 2).length);
  const status = colors
    ? word ? <>{word}{preview && <strong className="score-tag">+{preview.total} pts</strong>}</>
      : last ? last.word + "  +" + last.score + (last.layerPoints ? " · Layer " + layers + " complete!" : " pts")
      : friend ? "Friend’s score · "+friend+" points" : replay ? "Beat your daily score of " + dailyScore + "." : "Trace 4+ letters. Each color step scores 1."
    : word ? word + (cascade > 0 ? "  ·  +" + cascade + " cascade" : "")
      : last ? last.word + "  +" + last.score + " pts" + (last.bonus ? "  ·  +" + last.bonus + " cascade" : "")
      : "Classic · Max all 25 tiles to win.";
  const layerText = layers + (layers === 1 ? " full layer" : " full layers");
  const share = [
    "Morph Grid " + (past ? "Archive #" + number : practice ? "Practice" : "#" + number),
    colors ? medal + " · " + layerText : isWin ? medal + " · " + moves + " moves" : purpleCount + "/25 tiles maxed",
    score + " points · " + hintsUsed + (hintsUsed === 1 ? " hint" : " hints"),
    grid.map(row => row.map(t => colors ? shade(t.progress).icon : ["⬜", "🟩", "🟪"][t.progress]).join("")).join("\n"),
    shareUrl("grid"),
  ].join("\n");

  function resetSelection() {
    setUnlocked([]);
    setError("");
    setPath([]);
    pointer.current = null;
  }

  function select(p: number, dragging: boolean) {
    if (isEnded) return;
    setError("");
    if (unlocked.length) setUnlocked([]);
    if (scored.length) { setScored([]); setBonus([]); }
    clock.touch();
    const before = livePath.current;
    const next = traceTile(before, p, dragging);
    if (next === before) {
      if (!dragging) setError("Choose a neighbor or clear the path.");
      return;
    }
    if (sound) {
      if (next.length < before.length) playBacktrack();
      else playTileSelect(before.length);
    }
    setPath(next);
  }

  function trace(event: PointerEvent<HTMLDivElement>, start = false) {
    if (isEnded || !event.isPrimary || (!start && event.pointerId !== pointer.current?.id)) return;
    if (start && event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 5 / rect.width;
    const y = (event.clientY - rect.top) * 5 / rect.height;
    if (x < 0 || y < 0 || x >= 5 || y >= 5) {
      if (pointer.current) {
        pointer.current.point = null;
        pointer.current.tapTip = false;
      }
      return;
    }
    const point = { x, y };
    if (start) {
      // Keep Enter on the word after a swipe, without stealing a keyboard
      // player's ability to tab to a tile and select it with Enter or Space.
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      const last = Math.floor(y) * 5 + Math.floor(x);
      const path = livePath.current;
      // A tap on the tip removes it. Wait for release so dragging from
      // that same tile can continue the word or backtrack one tile at a time.
      const tapTip = path[path.length - 1] === last;
      pointer.current = { id: event.pointerId, point, last, tapTip };
      if (!tapTip) select(last, false);
    } else if (pointer.current) {
      for (const cell of crossedTiles(pointer.current.point ?? point, point)) {
        if (cell !== pointer.current.last) {
          pointer.current.tapTip = false;
          select(cell, true);
        }
        pointer.current.last = cell;
      }
      pointer.current.point = point;
    }
  }

  function boardChanged() {
    if (practice) return false;
    const stored = loadGridGameState(day);
    if (!stored || (stored.moves <= moves && !stored.isEnded && (stored.hintsUsed ?? 0) <= hintsUsed)) return false;
    const updated = openGrid(day, stored);
    resetSelection();
    setRound(updated);
    setResult(updated.isEnded);
    setError("Board updated in another tab.");
    return true;
  }

  function reveal() {
    if (isEnded || ((!practice || past) && hintsUsed >= 3 && !hinted) || boardChanged()) return;
    resetSelection();
    if (sound) hintSound();
    setScored([]);
    setBonus([]);
    setPath(round.route);
    clock.touch();
    const next = { ...round, ...clock.stamp(), hintsUsed: hintsUsed + Number(!hinted), hintedAt: moves };
    setRound(next);
    attempt.update(playFacts(next), next.startTime);
    if (!practice) saveGridGameState(next);
  }

  function submit() {
    if (isEnded || boardChanged()) return;
    const invalid = gridError(round, path);
    if (invalid) {
      setError(invalid);
      attempt.reject(invalid);
      if (sound) playInvalidMove();
      return;
    }
    const step = advanceGrid({ ...round, ...clock.stamp() }, path)!;
    resetSelection();
    setBonus(step.bonus);
    setScored([...path, ...step.bonus]);
    const next = step.next;
    attempt.update(playFacts(next), next.startTime);
    if (practice) setRound(next);
    else {
      const saved = recordGrid(step);
      setRound(saved);
      if(saved.moves===1)count("start","grid");
      if(saved.isEnded){keepResult(saved);count("finish","grid");}
      if (!saved.isEnded) setUnlocked((saved.awards ?? []).filter(id => !round.awards?.includes(id)));
      if (next.newBest) setPersonalBest(next.score);
    }
    if (sound) {
      if (next.isWin) playWin();
      else if (next.isEnded) playLose();
      else playWordSubmit(word.length, !!step.color?.layerPoints || step.points.power > 0);
    }
    if (next.isEnded) { setResult(true); setFresh(true); }
  }

  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (isEnded || document.querySelector("dialog[open]") || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") resetSelection();
      else if (e.key === "Backspace") { setPath(livePath.current.slice(0, -1)); setError(""); }
      else if (e.key === "Enter" && !e.repeat && !(e.target instanceof HTMLButtonElement) &&
        !(e.target instanceof HTMLAnchorElement) && path.length) submit();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });

  const details = <>
    {colors && <div className="color-target">
      <Medal /><b>{isEnded ? medal + (past ? " · Archive" : practice ? " · Practice" : " earned") :
        target ? (medalScores[target] - score) + " to " + MEDAL_CONFIGS[target].label : "Finish for Platinum!"}</b>
      <span>{replay ? "Daily " + dailyScore : personalBest ? "Best " + personalBest : limit + " moves"}</span>
    </div>}
    <div className="log">
      {!moves && <p className="log-note">{colors
        ? "Trace neighboring letters, including diagonals. Look for the lowest numbers to finish a layer."
        : "Classic Grid · Drag or tap neighboring letters. Use each tile twice to turn it purple."}</p>}
      {submittedWords.map(w => <div className="entry" key={w.word}>
        <b>{w.word}</b>
        {!!w.layerPoints && <span>Layer +{w.layerPoints}</span>}
        {!w.layerPoints && !!w.bonus && <span>+{w.bonus} <Sparkles /></span>}
        {!!w.power && <span aria-label={w.power + (w.power === 1 ? " lightning tile" : " lightning tiles")}>
          <Zap aria-hidden="true" />{w.power > 1 && "×" + w.power}
        </span>}
        {!!w.score && <strong>+{w.score}</strong>}
      </div>).reverse()}
    </div>
    {colors ? <>
      <div className="medal-track color-medals" aria-label="Score targets">
        {medalOrder.map(name => <div key={name} aria-current={medalType === name ? "step" : undefined}
          className={medalType === name ? (isEnded ? "earned" : "on-track") : score >= medalScores[name] ? "passed" : ""}>
          <Medal />{MEDAL_CONFIGS[name].label}<b>{medalScores[name]}</b>
        </div>)}
      </div>
      <div className="challenge"><Sparkles /><p><b>Fill a layer · +{LAYER_BONUS}</b>Raise all 25 tiles to level {layers + 1}. Higher levels carry over.</p></div>
      <div className="challenge"><Zap /><p><b>Extra steps</b>5, 6 or 7+ letters boost 1, 2 or 3 more tiles. Lightning steps twice.</p></div>
    </> : <>
      <div className="medal-track" aria-label="Finish by move number to earn a medal">
        {[8, 12, 15, 20].map(target => {
          const label = MEDAL_CONFIGS[getMedalForMoves(target, true)].label;
          return <div key={target} className={isWin && label === medal ? "earned" : target <= moves ? "passed" : ""}>
            <Medal />{label}<b>≤{target}</b>
          </div>;
        })}
      </div>
      <div className="challenge"><Sparkles /><p><b>Cascade bonus</b>Use 5, 6 or 7+ letters to charge 1, 2 or 3 extra tiles.</p></div>
      <div className="challenge"><Zap /><p><b>Lightning tile</b>Remix its row and earn 20 extra points.</p></div>
    </>}
  </>;

  return <main className="arena grid">
    <RoundTitle archiveDay={past ? day : undefined} game="grid" number={number} practice={practice} change={change} newRound={shuffle} help={() => colors ? help("grid") : setClassicHelp(true)} />
    <div className="play-area">
      <section className="board grid-board" aria-label="Grid board">
        <div className="meter">
          <div className={left <= 3 ? "warning" : ""}><b>{left}</b>Moves left</div>
          {colors ? <>
            <div className="color-score">
              <b key={score}>{score}</b>Score
            </div>
            <div className="layer-count"><b>{filled}<span>/25</span></b>Layer {layers + 1} · +{LAYER_BONUS}</div>
          </> : <>
            <div><b>{purpleCount}<span>/25</span></b>Tiles maxed</div>
            <div><b key={score}>{score}</b>Points</div>
          </>}
        </div>
        {colors ? <div className="layer-track" role="progressbar" aria-label={"Tiles at level " + (layers + 1)}
          aria-valuemin={0} aria-valuemax={25} aria-valuenow={filled}>
          {tiles.map((_, i) => <i key={i} className={i < filled ? "filled" : ""} style={{ background: i < filled ? shade(layers + 1).fill : undefined }} />)}
        </div> : <div className="charge-track" aria-label="Charge progress">
          <i style={{ width: tiles.reduce((s, t) => s + 2 * t.progress, 0) + "%" }} />
        </div>}
        <div className="grid-slot">
          <div className="grid-mat">
            <div className="tile-grid" role="group" aria-label="Letter grid" tabIndex={-1}
              onPointerDown={e => trace(e, true)} onPointerMove={e => trace(e)}
              onPointerUp={e => {
                if (pointer.current?.id !== e.pointerId) return;
                trace(e);
                if (pointer.current.tapTip) select(pointer.current.last, false);
                pointer.current = null;
              }}
              onLostPointerCapture={e => {
                // Touch can transfer implicit capture from a child to the mat.
                if (e.target === e.currentTarget && pointer.current?.id === e.pointerId) pointer.current = null;
              }}
              onPointerCancel={e => { if (pointer.current?.id === e.pointerId) pointer.current = null; }}
              onContextMenu={e => e.preventDefault()}>
              {tiles.map((tile, i) => {
                const picked = path.includes(i);
                const tileShade = shade(tile.progress);
                const extra = preview?.bonus.includes(i);
                const label = colors ? tileShade.name + " level " + tile.progress : "tier " + (tile.progress + 1);
                return <button key={i} aria-label={tile.char + ", row " + (tile.row + 1) + ", column " + (tile.col + 1) +
                  ", " + label + (tile.isPower ? ", lightning" : "") + (extra ? ", bonus" : "")}
                  style={colors && !picked ? { backgroundColor: tileShade.fill } : undefined}
                  className={"cell " + (colors ? "color-cell" : "tier-" + tile.progress) +
                    (picked ? " picked" : "") + (extra ? " extra" : "") +
                    (path[path.length - 1] === i ? " trace-tip" : "")}
                  disabled={isEnded} aria-pressed={picked} onClick={e => { if (e.detail === 0) select(i, false); }}>
                  <b key={tile.char}>{tile.char}</b>
                  {scored.includes(i) && !picked && <i key={"score-" + moves} className="scored-tile" aria-hidden="true"
                    style={{ animationDelay: Math.min(10, scored.indexOf(i)) * 26 + "ms" }} />}
                  {colors ? <span key={tile.progress} className="tile-level">{tile.progress || ""}</span> :
                    <span className="level">{tile.progress === 2 ? <Check /> : tile.progress === 1 ? "•" : ""}</span>}
                  {tile.isPower && <Zap className="bolt" fill="#ffda52" />}
                  {picked && <small>{path.indexOf(i) + 1}</small>}
                  {bonus.includes(i) && <span key={moves} className="pop">+1</span>}
                </button>;
              })}
              <svg className="trace" aria-hidden="true" viewBox="0 0 500 500">
                {path.slice(1).map((to, index) => {
                  const from = path[index];
                  const x = (from % 5) * 100 + 50, y = Math.floor(from / 5) * 100 + 50;
                  const dx = (to % 5 - from % 5) * 100, dy = (Math.floor(to / 5) - Math.floor(from / 5)) * 100;
                  // Only link the edges of the selected tiles. Leave glyphs and level numbers clear.
                  const line = { x1: x + dx * .34, y1: y + dy * .34, x2: x + dx * .66, y2: y + dy * .66 };
                  return <g key={from + "-" + to}><line {...line} /><line {...line} className="thread" /></g>;
                })}
              </svg>
            </div>
          </div>
        </div>
        <div className={"feedback " + (error ? "warning shake" : path.length ? "spelling" : "")} role="status">
          <span>{error || status}</span>
          {!!boosts && !error && <small className="grid-boosts"><Sparkles />{boosts}</small>}
          {!!unlocked.length && <MoveBadges ids={unlocked} />}
          {colors && !isEnded && !error && !word && moves > 0 && !unlocked.length &&
            <small className="pocket-medal"><Medal />{target ? (medalScores[target] - score) + " to " +
              MEDAL_CONFIGS[target].label : "Finish for Platinum!"}</small>}
        </div>
        {isEnded ? <button className="primary" onClick={() => setResult(true)}>View results <ChevronRight /></button> :
          <div className="actions">
            <button className="subtle" disabled={!path.length} onClick={() => { if (sound) playBacktrack(); resetSelection(); }}><Eraser /> Clear</button>
            <button className="subtle" disabled={(!practice || past) && hintsUsed >= 3 && !hinted} onClick={reveal}>
              <Lightbulb />{hinted ? "Repeat" : practice && !past ? "Hint" : "Hint · " + (3 - hintsUsed)}
            </button>
            <button className="primary" disabled={path.length < 4} onClick={submit}>Submit <ArrowRight /></button>
          </div>}
        <div className="grid-footer">
          {colors ? <ColorScale /> : <div className="key-info grid-legend">
            <p><i className="tier-0" />Fresh</p><ArrowRight /><p><i className="tier-1" />Charged</p><ArrowRight /><p><i className="tier-2" />Max</p>
          </div>}
          <button className="grid-words" aria-haspopup="dialog" onClick={() => setShowWords(true)}
            aria-label={`Words found, ${moves} of ${limit}. View words and medals`}>
            <List /> Words {moves}/{limit}
          </button>
        </div>
      </section>
      <aside className="tracker">
        <h2><List /> Words found <small>{moves}/{limit}</small></h2>
        {details}
      </aside>
    </div>
    {classicHelp && <Rules game="grid" classic close={() => setClassicHelp(false)} />}
    {showWords && <Modal title="Words & medals" accent="grid" close={() => setShowWords(false)}>
      <div className="grid">
        <b>Words found · {moves}/{limit}</b>
        {details}
      </div>
    </Modal>}
    {result && <Result game="grid" won={isWin} title={isWin ? medal + " grid!" : "Out of moves"}
      summary={(colors ? score + " points · " + layerText : purpleCount + "/25 tiles maxed · " + moves + " moves · " + score + " points") +
        (past ? " · Archive" : practice ? " · Practice" : "")}
      info={{day,board:"grid",daily:!practice,past,score,won:isWin,target:colors ? friend : undefined,standard:colors}} share={share} awards={practice ? [] : round.awards} fresh={fresh} close={() => { setResult(false); setFresh(false); }}>
      {colors && <div className="color-recap" aria-label="Score breakdown">
        <b>{score - layers * LAYER_BONUS} color steps</b> + <b>{layers * LAYER_BONUS} layer points</b>
      </div>}
      {!practice && colors && round.newBest && <p className="replay-note">New personal best!</p>}
      {replay && <p className="replay-note">{score > dailyScore ? "You beat your daily by " + (score - dailyScore) + "!" :
        score === dailyScore ? "You matched your daily!" : "Daily score · " + dailyScore}</p>}
      <p className="muted">Longest word · {submittedWords.reduce((a, w) => a.length >= w.word.length ? a : w.word, "")}</p>
      {past && <><button className="primary" onClick={()=>change(false)}>Play today’s Grid</button>
        <button className="subtle" onClick={retry}>Replay this board</button></>}
      {colors && (!practice || replay) && <button className="subtle" onClick={retry}>
        <RotateCcw /> Beat {replay ? dailyScore : score} in practice
      </button>}
      {!practice && <NextDaily day={day} current="grid" won={isWin} />}
      {!past && <button className={practice ? "primary" : "subtle"} onClick={shuffle}><RotateCcw /> New practice board</button>}
    </Result>}
  </main>;
}
