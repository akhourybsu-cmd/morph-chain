import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowDown, ArrowRight, ArrowUp, Check, ChevronRight, Delete, Flag, Gem, Lightbulb,
  Link2, RotateCcw, Target, Undo2, Zap,
} from "lucide-react";
import { NextDaily, Result, RoundTitle, type PlayProps } from "@/components/play/Club";
import { getPracticePuzzle, puzzleForDay, calculateDistance, getHints, type ChainLength, type ChainPuzzle } from "@/lib/gameLogic";
import { advanceChain, chainError, currentWord, nextHint, openChain, swapState, undoChain, type ChainRound } from "@/lib/chain/round";
import { playKeyPress, playMorphError, playMorphSuccess, playWin, playLose } from "@/lib/chain/audioManager";
import { loadGameState, loadSettings, saveSettings, type GameState } from "@/lib/storage";
import { readLocal, recordChain, saveLocal } from "@/lib/records";

const keyboard = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const practiceKey = (length: number) => "morph.practice.chain." + length;

export default function ChainPage(props: PlayProps) {
  const [params, setParams] = useSearchParams();
  const length = params.get("length") === "5" ? 5 : 4;
  const practice = params.get("mode") === "practice";
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    function refresh(event: StorageEvent) {
      if (!practice && event.key === "morphchain_state_" + length) setRevision(v => v + 1);
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [practice, length]);
  function switchTo(n: ChainLength, free: boolean) {
    setParams({ ...(n === 5 ? { length: "5" } : {}), ...(free ? { mode: "practice" } : {}) }, { replace: true });
  }
  function shuffle(previous: number) {
    const p = getPracticePuzzle(length, previous, props.day);
    saveLocal(practiceKey(length), openChain(p, loadSettings().hardMode));
    setRevision(v => v + 1);
    switchTo(length, true);
  }
  return <ChainBoard key={[length, practice, revision].join("-")} {...props} length={length}
    practice={practice} shuffle={shuffle} switchTo={switchTo} />;
}

function startRound(length: ChainLength, practice: boolean, day: string) {
  const saved = practice ? readLocal<GameState>(practiceKey(length)) : loadGameState(length);
  const puzzle = !practice ? puzzleForDay(length, day) :
    saved?.date === day && Number.isSafeInteger(saved.puzzleIndex) && saved.puzzleIndex >= 0
      ? puzzleForDay(length, day, saved.puzzleIndex)
      : getPracticePuzzle(length, undefined, day);
  const state = openChain(puzzle, loadSettings().hardMode, saved);
  // A completed puzzle from the old rotation already counted towards today's
  // stats. Keep the receipt, even if the original target wasn't stored.
  const prior = !practice && saved?.date === day && saved.completed && !state.completed ? saved : null;
  return { puzzle, state, prior };
}

function direction(from: string, to: string, goal: string) {
  const before = calculateDistance(from, goal);
  const after = calculateDistance(to, goal);
  return before === after ? 0 : before > after ? 1 : -1;
}

function Solution({ puzzle }: { puzzle: ChainPuzzle }) {
  let state = openChain(puzzle, false);
  const words = [puzzle.startWord];
  while (!state.completed) {
    const word = nextHint(puzzle, state);
    if (!word) break;
    words.push(word);
    state = advanceChain(puzzle, state, word)!;
  }
  return <p className="example">{words.join(" → ")}</p>;
}

function ChainBoard({ length, day, number, practice, switchTo, shuffle, help, sound }: PlayProps & {
  length: ChainLength; practice: boolean; switchTo: (length: ChainLength, practice: boolean) => void;
  shuffle: (index: number) => void;
}) {
  const [{ puzzle, state, prior }] = useState(() => startRound(length, practice, day));
  useEffect(() => {
    if (practice) saveLocal(practiceKey(length), state);
  }, [practice, state, length]);
  const [round, setRound] = useState(state);
  const [result, setResult] = useState(state.completed);
  const [draft, setDraft] = useState("");
  const [position, setPosition] = useState<number | null>(null);
  const [error, setError] = useState("");
  const { moves, completed, won, hard, hintsUsed, goal } = round;
  const current = currentWord(puzzle, round);
  const swap = swapState(round);
  const left = puzzle.maxMoves - moves.length;
  const par = puzzle.minDistance + 2;
  const hinted = round.hintedAt === current;
  const latest = moves[moves.length - 1];
  const trend = latest && direction(latest.from, latest.to, goal);
  const progress = getHints(current, goal);
  const hint = hinted && !completed ? nextHint(puzzle, round) : null;
  const canSubmit = draft.length === length && !completed;
  const status = draft ? "Check your word, then submit." : moves.length
    ? (trend === 1 ? "Closer!" : trend === 0 ? "Same distance." : "A longer route.") + " Change " + (swap.ready ? "one or two letters." : "one letter.")
    : "Tap a tile to change it, or type a new word.";
  const newPractice = () => shuffle(puzzle.puzzleIndex);

  function resetInput() {
    setDraft("");
    setPosition(null);
    setError("");
  }

  function commit(next: ChainRound) {
    resetInput();
    if (practice) {
      saveLocal(practiceKey(length), next);
    } else {
      const stored = loadGameState(length);
      if (stored?.date === day && stored.completed) {
        setRound(openChain(puzzle, hard, stored));
        setResult(true);
        return;
      }
      next = recordChain(puzzle, next, next.moves.some(m => direction(m.from, m.to, goal) < 0));
      if (next.completed) {
        void Promise.all([
          import("@/lib/sessionSync").then(m => m.saveSessionToSupabase(day, length, next.moves, true, next.won, next.hintsUsed)),
          import("@/lib/supabaseSync").then(m => m.syncStatsToSupabase()),
        ]).catch(() => { /* The local result is already saved. */ });
      }
    }
    setRound(next);
    if (next.completed) setResult(true);
  }

  function submit() {
    if (completed) return;
    const invalid = chainError(puzzle, round, draft);
    if (invalid) {
      setError(invalid);
      if (sound) playMorphError();
      return;
    }
    const next = advanceChain(puzzle, round, draft)!;
    commit(next);
    if (sound) (next.won ? playWin : next.completed ? playLose : playMorphSuccess)();
    if (!next.completed && !nextHint(puzzle, next)) {
      setError("No direct route found in time. Undo to try another path.");
    }
  }

  function type(key: string) {
    if (completed) return;
    setError("");
    if (sound) playKeyPress();
    if (position !== null) {
      const chars = [...(draft.length === length ? draft : current)];
      chars[position] = key;
      setDraft(chars.join(""));
      setPosition(null);
    } else setDraft(value => value.length >= length ? key : value + key);
  }

  function erase() {
    setError("");
    setPosition(null);
    setDraft(s => s.slice(0, -1));
  }

  function reveal() {
    const next = nextHint(puzzle, round);
    if (!next) return setError("Try Undo to reopen a route to the goal.");
    commit({ ...round, hintedAt: current, hintsUsed: hintsUsed + Number(!hinted) });
  }

  // Let the same input rules handle the hardware keyboard and the touch keys.
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (prior || completed || e.ctrlKey || e.altKey || e.metaKey || document.querySelector("dialog[open]")) return;
      if (/^[a-z]$/i.test(e.key)) type(e.key.toUpperCase());
      else if (e.key === "Backspace") erase();
      else if (e.key === "Escape") resetInput();
      else if (e.key === "Enter" && !e.repeat && draft && !(e.target instanceof HTMLAnchorElement)) submit();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });

  function changeHard() {
    if (moves.length) return;
    saveSettings({ ...loadSettings(), hardMode: !hard });
    commit({ ...round, hard: !hard });
  }

  const share = [
    "Morph Chain " + (practice ? "Practice" : "#" + number) + " · " + length + " letters" + (hard ? " · Hard" : ""),
    moves.map(m => getHints(m.to, goal).map(h => h === "match" ? "🟩" : h === "present" ? "🟨" : "⬜").join("")).join("\n"),
    (won ? moves.length + " moves · Par " + par : "Out of moves") + " · " + hintsUsed + " hints",
    window.location.origin + "/chain" + (length === 5 ? "?length=5" : ""),
  ].join("\n");

  const title = <RoundTitle game="chain" number={number} practice={practice} change={v => switchTo(length, v)}
    newRound={newPractice} help={() => help("chain")} />;
  if (prior) return <main className="arena chain">
    {title}
    <section className="board result">
      <h2>{prior.won ? "Chain complete!" : "Out of moves"}</h2>
      <p>Today’s {length}-letter result from the earlier puzzle is saved.</p>
      <NextDaily day={day} current={length} won={prior.won} />
      <button className="subtle" onClick={() => switchTo(length === 4 ? 5 : 4, false)}>
        View {length === 4 ? 5 : 4} letters
      </button>
      <button className="subtle" onClick={newPractice}><RotateCcw /> New practice puzzle</button>
    </section>
  </main>;

  return <main className="arena chain">
    {title}
    <div className="play-area">
      <section className="board chain-board" aria-label="Chain board">
        <div className="chain-options">
          <div className="tabs">
            {([4, 5] as const).map(n => {
              const saved = loadGameState(n);
              return <button key={n} aria-pressed={length === n} onClick={() => switchTo(n, practice)}>
                {n} letters{!practice && saved?.date === day && saved.won && <Check />}
              </button>;
            })}
          </div>
          <button className="hard" role="switch" aria-checked={hard} disabled={!!moves.length}
            onClick={changeHard} title="Every move must bring you closer. Choose before starting.">
            <i /> Hard mode
          </button>
        </div>
        <div className="start-goal">
          <div><small>Start</small><b>{puzzle.startWord}</b></div>
          <ArrowRight />
          <div><small><Flag fill="currentColor" /> Goal</small><b>{goal}</b></div>
        </div>
        <div className="chain-meter">
          <span className={left <= 2 ? "warning" : ""}>{left} moves left</span>
          <div className="ticks">{Array.from({ length: puzzle.maxMoves }, (_, i) =>
            <i key={i} className={i < left ? "lit" : ""} />)}</div>
          <span><Target /> Par {par}</span>
        </div>
        <div key={current} aria-label={"Current word " + current} className={"letter-tray " + (error ? "shake" : "")}>
          {[...current].map((letter, i) =>
            <button key={i} aria-label={"Letter " + (i + 1) + ", " + (draft[i] || letter) + ", " + progress[i]}
              aria-pressed={i === position} disabled={completed}
              className={"letter " + (draft ? draft[i] ? "typed" : "ghost" : progress[i])}
              onClick={() => {
                setError("");
                if (!swap.ready || draft.length < length) setDraft("");
                setPosition(position === i ? null : i);
              }}>
              {draft[i] || letter}
            </button>)}
        </div>
        <div role="status" className={"feedback " + (error ? "warning" : "")}>
          {completed ? won ? "Goal reached!" : "Out of moves" : error || (position !== null ?
            "Choose a letter to replace " + (draft[position] || current[position]) + "." :
            hint && !draft ? "Try " + hint + " next." : status)}
        </div>
        {length === 5 && <div className={"swap " + (swap.ready ? "ready" : "")}>
          <Zap />Double Swap {swap.ready ? "ready" : swap.spent ? "used" : "· " + moves.length + "/3"}
          {swap.ready && " · Change up to 2 letters"}
        </div>}
        {completed ? <button className="primary" onClick={() => setResult(true)}>View results <ChevronRight /></button> : <>
          <div className="actions">
            <button className="subtle" onClick={() => commit(undoChain(round))} disabled={!moves.length}>
              <Undo2 /> Undo
            </button>
            <button className="subtle" onClick={reveal} disabled={hinted || (!practice && hintsUsed >= 3)}>
              <Lightbulb /> Hint{!practice && " · " + (3 - hintsUsed)}
            </button>
            <button className="primary" onClick={submit} disabled={!canSubmit}>Submit <ArrowRight /></button>
          </div>
          <div className="keyboard" aria-label="On-screen keyboard">
            {keyboard.map((row, i) => <div key={row}>
              {i === 2 && <button onClick={resetInput} className="wide" aria-label="Clear input">Clear</button>}
              {[...row].map(k => <button key={k} onClick={() => type(k)}>{k}</button>)}
              {i === 2 && <button onClick={erase} className="wide" aria-label="Backspace"><Delete /></button>}
            </div>)}
          </div>
        </>}
      </section>
      <aside className="tracker">
        <h2><Link2 /> Your chain <small>{moves.length}/{puzzle.maxMoves}</small></h2>
        <div className="log" aria-label="Move history">
          {[puzzle.startWord, ...moves.map(m => m.to)].map((word, i) => {
            const trend = i ? direction(moves[i - 1].from, word, goal) : 0;
            return <div className="entry" key={word}>
              <span>{i || "Start"}</span>
              <div className="mini-tiles">{getHints(word, goal).map((h, j) => <b className={h} key={j}>{word[j]}</b>)}</div>
              {i > 0 && (word === goal ? <Check /> : trend > 0 ? <ArrowUp aria-label="Closer" /> :
                trend === 0 ? <ArrowRight aria-label="Level" /> : <ArrowDown aria-label="Farther" />)}
            </div>;
          }).reverse()}
        </div>
        <div className="key-info">
          <p><i className="match" />Right spot</p><p><i className="present" />Wrong spot</p>
        </div>
        <div className="challenge"><Gem /> <p><b>Diamond target</b>Reach the goal in {puzzle.minDistance} moves or fewer.</p></div>
      </aside>
    </div>
    {completed && result && <Result game="chain" won={won}
      title={!won ? "Out of moves" : moves.length <= puzzle.minDistance ? "Diamond chain!" : moves.length < par ? "Under par!" : "Chain complete!"}
      summary={(won ? "Solved in " + moves.length + " moves · Par " + par : "One route to " + goal) +
        (practice ? " · Practice" : "")} share={share} awards={round.awards} close={() => setResult(false)}>
      {won ? <p className="example">{[puzzle.startWord, ...moves.map(m => m.to)].join(" → ")}</p> : <Solution puzzle={puzzle} />}
      {!practice && <NextDaily day={day} current={length} won={won} />}
      <button className="subtle" onClick={newPractice}><RotateCcw /> New practice puzzle</button>
    </Result>}
  </main>;
}
