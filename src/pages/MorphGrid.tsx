import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, Check, ChevronRight, Eraser, Lightbulb, List, Medal, RotateCcw, Sparkles, Zap } from "lucide-react";
import { Modal, NextDaily, Result, RoundTitle, type PlayProps } from "@/components/play/Club";
import { loadDictionary, isDictionaryLoaded } from "@/lib/grid/dictionary";
import { playBacktrack, playInvalidMove, playTileSelect, playWordSubmit } from "@/lib/grid/audioManager";
import { playWin, playLose } from "@/lib/chain/audioManager";
import { adjacent, advanceGrid, GRID_LIMIT, gridError, openGrid, wordOn, type GridRound } from "@/lib/grid/round";
import { loadGridGameState, saveGridGameState, type GridGameState } from "@/lib/gridStorage";
import { getMedalForMoves, MEDAL_CONFIGS } from "@/lib/gridAchievements";
import { readLocal, recordGrid, saveLocal } from "@/lib/records";

const practiceKey = "morph.practice.grid";
const newSeed = () => "practice-" + Date.now() + "-" + Math.random();

export default function GridPage(props: PlayProps) {
  const [params, setParams] = useSearchParams();
  const practice = params.get("mode") === "practice";
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    function refresh(event: StorageEvent) {
      if (!practice && event.key === "morphGrid_gameState_" + props.day) setRevision(v => v + 1);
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
  if (!ready) return <main className="loading" role="status">{failed ? <>
    The Grid dictionary couldn’t load. Your saved board is safe.
    <button className="subtle" onClick={() => setFailed(false)}>Try again</button>
  </> : "Shuffling letters…"}</main>;
  return <GridBoard {...props} key={[practice, revision].join("-")} practice={practice} change={change} shuffle={shuffle} />;
}

function GridBoard({ day, number, sound, help, practice, change, shuffle }: PlayProps & {
  practice: boolean; change: (practice: boolean) => void; shuffle: () => void;
}) {
  const [round, setRound] = useState(() => {
    const saved = practice ? readLocal<GridGameState>(practiceKey) : loadGridGameState(day);
    return openGrid(practice ? saved?.dailySeed ?? newSeed() : day, saved);
  });
  const [result, setResult] = useState(round.isEnded);
  const [fresh, setFresh] = useState(false);
  const [showWords, setShowWords] = useState(false);
  useEffect(() => {
    if (practice) saveLocal(practiceKey, round);
  }, [practice, round]);
  const [path, setPath] = useState<number[]>([]);
  const [bonus, setBonus] = useState<number[]>([]);
  const [error, setError] = useState("");
  const pointer = useRef<{ id: number; at: number } | null>(null);
  const { grid, score, submittedWords, isWin, isEnded, purpleCount, moves, hintsUsed } = round;
  const tiles = grid.flat();
  const last = submittedWords[moves - 1];
  const left = GRID_LIMIT - moves;
  const word = wordOn(grid, path);
  const hinted = round.hintedAt === moves;
  const medal = MEDAL_CONFIGS[getMedalForMoves(moves, isWin)].label;
  const cascade = Math.min(3, word.length - 4, tiles.filter((t, p) => !path.includes(p) && t.progress < 2).length);
  const status = word ? word + (cascade > 0 ? "  ·  +" + cascade + " cascade" : "") :
    last ? last.word + "  +" + last.score + " pts" + (last.bonus ? "  ·  +" + last.bonus + " cascade" : "") :
    "Trace 4+ letters. Max all 25 tiles to win.";
  const share = [
    "Morph Grid " + (practice ? "Practice" : "#" + number),
    isWin ? medal + " · " + moves + " moves" : purpleCount + "/25 tiles maxed",
    score + " points · " + hintsUsed + " hints",
    grid.map(row => row.map(t => ["⬜", "🟩", "🟪"][t.progress]).join("")).join("\n"),
    window.location.origin + "/grid",
  ].join("\n");

  function resetSelection() {
    setError("");
    setPath([]);
    pointer.current = null;
  }

  function select(p: number, dragging: boolean) {
    if (isEnded) return;
    setError("");
    const previous = path.indexOf(p);
    if (previous >= 0) {
      if (dragging && previous !== path.length - 2) return;
      setPath(path.slice(0, previous === path.length - 1 ? previous : previous + 1));
      if (sound) playBacktrack();
      return;
    }
    if (path.length && !adjacent(p, path[path.length - 1])) {
      if (!dragging) setError("Choose a neighbor or clear the path.");
      return;
    }
    if (sound) playTileSelect(path.length);
    setPath([...path, p]);
  }

  function trace(event: PointerEvent<HTMLDivElement>, start = false) {
    if (isEnded || !event.isPrimary || (!start && event.pointerId !== pointer.current?.id)) return;
    if (start && event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 5 / rect.width;
    const y = (event.clientY - rect.top) * 5 / rect.height;
    if (x < 0 || y < 0 || x >= 5 || y >= 5) return;
    // An inset hit region keeps diagonal swipes from catching a corner.
    if (!start && Math.hypot(x % 1 - .5, y % 1 - .5) > .46) return;
    const p = Math.floor(y) * 5 + Math.floor(x);
    if (start) {
      event.currentTarget.setPointerCapture(event.pointerId);
    } else if (pointer.current?.at === p) return;
    pointer.current = { id: event.pointerId, at: p };
    select(p, !start);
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
    if (isEnded || boardChanged()) return;
    resetSelection();
    setPath(round.route);
    const next = { ...round, hintsUsed: hintsUsed + Number(!hinted), hintedAt: moves };
    setRound(next);
    if (!practice) saveGridGameState(next);
  }

  function submit() {
    if (isEnded || boardChanged()) return;
    const invalid = gridError(round, path);
    if (invalid) {
      setError(invalid);
      if (sound) playInvalidMove();
      return;
    }
    const step = advanceGrid(round, path)!;
    resetSelection();
    setBonus(step.bonus);
    const next = step.next;
    if (practice) setRound(next);
    else {
      setRound(recordGrid(step));
      if (next.isEnded) {
        void import("@/integrations/supabase/gridSession").then(m => m.upsertGridSession({
          date_local: day, session_id: day + "-" + next.startTime, moves: next.moves, words_used: next.moves,
          time_to_complete_ms: Date.now() - next.startTime, completed: true, won: next.isWin,
        })).catch(() => { /* The local result is already saved. */ });
      }
    }
    if (sound) {
      if (next.isWin) playWin();
      else if (next.isEnded) playLose();
      else playWordSubmit(word.length);
    }
    if (next.isEnded) { setResult(true); setFresh(true); }
  }

  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (isEnded || document.querySelector("dialog[open]") || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") resetSelection();
      else if (e.key === "Backspace") { setPath(p => p.slice(0, -1)); setError(""); }
      else if (e.key === "Enter" && !e.repeat && !(e.target instanceof HTMLButtonElement) &&
        !(e.target instanceof HTMLAnchorElement) && path.length) submit();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });

  const details = <>
    <div className="log">
      {!moves && <p className="log-note">Drag or tap neighboring letters, including diagonals. Use each tile twice to turn it purple.</p>}
      {submittedWords.map(w => <div className="entry" key={w.timestamp + w.word}>
        <b>{w.word}</b> {!!w.bonus && <span>+{w.bonus} <Zap /></span>} {w.score && <strong>+{w.score}</strong>}
      </div>).reverse()}
    </div>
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
  </>;

  return <main className="arena grid">
    <RoundTitle game="grid" number={number} practice={practice} change={change} newRound={shuffle} help={() => help("grid")} />
    <div className="play-area">
      <section className="board grid-board" aria-label="Grid board">
        <div className="meter">
          <div className={left <= 3 ? "warning" : ""}><b>{left}</b>Moves left</div>
          <div><b>{purpleCount}<span>/25</span></b>Tiles maxed</div>
          <div><b key={score}>{score}</b>Points</div>
        </div>
        <div className="charge-track" aria-label="Charge progress">
          <i style={{ width: tiles.reduce((s, t) => s + 2 * t.progress, 0) + "%" }} />
        </div>
        <div className="grid-slot">
          <div className="grid-mat">
            <div className="tile-grid" onPointerDown={e => trace(e, true)} onPointerMove={e => trace(e)}
              onPointerUp={() => { pointer.current = null; }} onPointerCancel={() => { pointer.current = null; }}
              onContextMenu={e => e.preventDefault()}>
              {tiles.map((tile, i) => {
                const picked = path.includes(i);
                return <button key={i} aria-label={tile.char + ", row " + (tile.row + 1) + ", column " + (tile.col + 1) +
                  ", tier " + (tile.progress + 1) + (tile.isPower ? ", lightning" : "")}
                  className={"cell tier-" + tile.progress + (picked ? " picked" : "")}
                  disabled={isEnded} aria-pressed={picked} onClick={e => { if (e.detail === 0) select(i, false); }}>
                  <b key={tile.char}>{tile.char}</b>
                  <span className="level">{tile.progress === 2 ? <Check /> : tile.progress === 1 ? "•" : ""}</span>
                  {tile.isPower && <Zap className="bolt" fill="#ffda52" />}
                  {picked && <small>{path.indexOf(i) + 1}</small>}
                  {bonus.includes(i) && <span key={moves} className="pop">+1</span>}
                </button>;
              })}
              <svg className="trace" aria-hidden="true" viewBox="0 0 500 500">
                <polyline points={path.map(p => ((p % 5) * 100 + 50) + "," + (Math.floor(p / 5) * 100 + 50)).join(" ")} />
              </svg>
            </div>
          </div>
        </div>
        <div className={"feedback " + (error ? "warning shake" : path.length ? "spelling" : "")} role="status">
          {error || status}
        </div>
        {isEnded ? <button className="primary" onClick={() => setResult(true)}>View results <ChevronRight /></button> :
          <div className="actions">
            <button className="subtle" disabled={!path.length} onClick={resetSelection}><Eraser /> Clear</button>
            <button className="subtle" disabled={!practice && hintsUsed >= 3 && !hinted} onClick={reveal}>
              <Lightbulb />{hinted ? "Repeat" : practice ? "Hint" : "Hint · " + (3 - hintsUsed)}
            </button>
            <button className="primary" disabled={path.length < 4} onClick={submit}>Submit <ArrowRight /></button>
          </div>}
        <div className="grid-footer">
          <div className="key-info grid-legend">
            <p><i className="tier-0" />Fresh</p><ArrowRight /><p><i className="tier-1" />Charged</p><ArrowRight /><p><i className="tier-2" />Max</p>
          </div>
          <button className="grid-words" aria-haspopup="dialog" onClick={() => setShowWords(true)}
            aria-label={`Words found, ${moves} of ${GRID_LIMIT}. View words and medals`}>
            <List /> Words {moves}/{GRID_LIMIT}
          </button>
        </div>
      </section>
      <aside className="tracker">
        <h2><List /> Words found <small>{moves}/{GRID_LIMIT}</small></h2>
        {details}
      </aside>
    </div>
    {showWords && <Modal title="Words & medals" accent="grid" close={() => setShowWords(false)}>
      <div className="grid">
        <b>Words found · {moves}/{GRID_LIMIT}</b>
        {details}
      </div>
    </Modal>}
    {result && <Result game="grid" won={isWin} title={isWin ? medal + " grid!" : "Out of moves"}
      summary={purpleCount + "/25 tiles maxed · " + moves + " moves · " + score + " points" + (practice ? " · Practice" : "")}
      share={share} awards={round.awards} fresh={fresh} close={() => { setResult(false); setFresh(false); }}>
      <p className="muted">Longest word · {submittedWords.reduce((a, w) => a.length >= w.word.length ? a : w.word, "")}</p>
      {!practice && <NextDaily day={day} current="grid" won={isWin} />}
      <button className={practice ? "primary" : "subtle"} onClick={shuffle}><RotateCcw /> New practice board</button>
    </Result>}
  </main>;
}
