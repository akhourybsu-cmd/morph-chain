import { playerKey } from "@/lib/localData";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight, CalendarDays, Check, ChevronRight, CircleHelp, Delete, Eye, Flag, Gem, Lightbulb,
  Link2, RotateCcw, Shuffle, Undo2, X, Zap,
} from "lucide-react";
import { NextDaily, Result, type PlayProps } from "@/components/play/Club";
import { getPracticePuzzle, puzzleForDay, getHints, type ChainLength, type ChainPuzzle } from "@/lib/gameLogic";
import { ChainHistory, ChainTrail } from "@/components/play/ChainTrail";
import { compareReplay, replayGoal, replayPrompt } from "@/lib/chain/replay";
import { chainRoute, diamondTarget } from "@/lib/chain/route";
import { advanceChain, askForHelp, chainError, currentWord, NUDGES, openChain, swapState, undoChain, type ChainRound } from "@/lib/chain/round";
import { hintSound, undoSound } from "@/lib/gameAudio";
import { playTileFocus, playKeyPress, playMorphError, playMorphSuccess, playWin, playLose } from "@/lib/chain/audioManager";
import { loadGameState, loadSettings, saveSettings, type GameState } from "@/lib/storage";
import { backspace, chooseTile, clearInput, enterLetter } from "@/lib/chain/input";
import { trackAttempt } from "@/lib/attempts";
import { count, keepResult } from "@/lib/engagement";
import { parseRound, edition, shareUrl } from "@/lib/links";
import { roundClock } from "@/lib/roundClock";
import { readLocal, recordChain, saveLocal } from "@/lib/records";

const keyboard = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const practiceKey = (length: number, replay: boolean) => (replay ? "morph.replay.chain." : "morph.practice.chain.") + length;

export default function ChainPage(props: PlayProps) {
  const [params, setParams] = useSearchParams();
  const length = params.get("length") === "5" ? 5 : 4;
  const {day,past,target,hard:requestedHard} = parseRound(params,props.day,String(length) as "4"|"5");
  const daily = loadGameState(length);
  const replay = params.get("mode") === "replay" && daily?.date === props.day && daily.completed;
  const practice = past || params.get("mode") === "practice" || replay;
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    function refresh(event: StorageEvent) {
      if (!practice && event.key === playerKey("morphchain_state_" + length)) setRevision(v => v + 1);
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [practice, length]);
  function switchTo(n: ChainLength, free: boolean, retry = false) {
    setParams({ ...(n === 5 ? { length: "5" } : {}), ...(free ? { mode: retry ? "replay" : "practice" } : {}) }, { replace: true });
  }
  function shuffle(previous: number, repeat = false) {
    if(past && repeat) {
      saveLocal("morph.archive.chain."+length,null);
      setRevision(v=>v+1);
      return;
    }
    const p = repeat ? puzzleForDay(length, props.day, previous) : getPracticePuzzle(length, previous, props.day);
    const retry = repeat && (!practice || replay);
    const hard = retry ? loadGameState(length)?.hard ?? false : loadSettings().hardMode;
    saveLocal(practiceKey(length, retry), openChain(p, hard));
    setRevision(v => v + 1);
    switchTo(length, true, retry);
  }
  return <div className="chain-page">
    <ChainBoard key={[length, day, past, practice, replay, revision].join("-")} {...props} day={day} number={edition(day)} past={past} requestedHard={requestedHard} friend={target} length={length}
      practice={practice} replay={replay} shuffle={shuffle} switchTo={switchTo} />
    <section className="help-page discover chain chain-explainer" aria-labelledby="word-ladder-heading">
      <h2 id="word-ladder-heading">A free daily word ladder game</h2>
      <p>Morph Chain is a word ladder: turn the start word into the goal by changing one letter at a time.
        Every step must make a word in the game’s dictionary, keep the same length and avoid words already in your chain.</p>
      <p>For example, <strong>COLD → CORD → CARD → WARD → WARM</strong> reaches WARM in four moves.
        This is a teaching example, not the answer to today’s puzzle.</p>
      <p>Play the four-letter daily puzzle or the five-letter bonus, which unlocks one Double Swap after three moves.
        Choose Hard mode before your first move or nudge to require a shorter single-letter route to the goal at every step.</p>
      <p>New daily puzzles arrive at midnight Eastern. No account is needed to play.
        Practice gives you more puzzles between daily games.</p>
      <nav className="discovery-links" aria-label="Word ladder guides">
        <Link to="/how-to-play">Learn the rules <ArrowRight /></Link>
        <Link to="/strategy">Word ladder strategies <ArrowRight /></Link>
        <Link to="/archive">Play past puzzles <ArrowRight /></Link>
      </nav>
    </section>
  </div>;
}

function startRound(length: ChainLength, practice: boolean, day: string, replay: boolean, past:boolean, requestedHard:boolean) {
  const saved = practice ? readLocal<GameState>(past ? "morph.archive.chain."+length : practiceKey(length, replay)) : loadGameState(length);
  const puzzle = !practice || replay || past ? puzzleForDay(length, day) :
    saved?.date === day && Number.isSafeInteger(saved.puzzleIndex) && saved.puzzleIndex >= 0
      ? puzzleForDay(length, day, saved.puzzleIndex)
      : getPracticePuzzle(length, undefined, day);
  const state = openChain(puzzle, requestedHard || loadSettings().hardMode, saved);
  // A completed puzzle from the old rotation already counted towards today's
  // stats. Keep the receipt, even if the original target wasn't stored.
  const prior = !practice && saved?.date === day && saved.completed && !state.completed ? saved : null;
  return { puzzle, state, prior };
}

const playFacts = (r: ChainRound) => ({
  moves: r.moves.length, finished: r.completed, won: r.won, best: r.baseline,
  hints: r.hintsUsed, reveals: r.revealsUsed, hard: r.hard,
});

function ChainBoard({ length, day, number, past, requestedHard, friend: suppliedTarget, practice, replay, switchTo, shuffle, help, sound }: PlayProps & {
  length: ChainLength; past:boolean; requestedHard:boolean; friend?:number; practice: boolean; replay: boolean; switchTo: (length: ChainLength, practice: boolean) => void;
  shuffle: (index: number, repeat?: boolean) => void;
}) {
  const [{ puzzle, state, prior }] = useState(() => startRound(length, practice, day, replay,past,requestedHard));
  const friend = suppliedTarget && suppliedTarget <= puzzle.maxMoves && suppliedTarget >= diamondTarget(puzzle, requestedHard)
    ? suppliedTarget : undefined;
  const practiceSlot=past ? "morph.archive.chain."+length : practiceKey(length,replay);
  useEffect(() => {
    if (practice) saveLocal(practiceSlot, state);
  }, [practice, state, practiceSlot]);
  const [round, setRound] = useState(state);
  const [clock] = useState(() => roundClock(state, state.moves.length,
    practice ? undefined : { day, board: length === 4 ? "chain4" : "chain5" }));
  const [attempt] = useState(() => trackAttempt({
    board: length === 4 ? "4" : "5", mode: past ? "archive" : replay ? "replay" : practice ? "practice" : "daily",
    day, puzzle: practice && !past && !replay ? puzzle.puzzleIndex : day, started: state.startTime,
    done: state.completed || !!prior, facts: playFacts(state),
  }));
  useEffect(() => attempt.open(), [attempt]);
  const [result, setResult] = useState(state.completed);
  const [fresh, setFresh] = useState(false);
  const [daily] = useState(() => replay ? loadGameState(length) : null);
  const [input, setInput] = useState(clearInput);
  const { draft, position } = input;
  const [error, setError] = useState("");
  const [undone, setUndone] = useState(false);
  const { moves, completed, won, hard, hintsUsed, revealsUsed, goal, baseline } = round;
  const current = currentWord(puzzle, round);
  const swap = swapState(round);
  const left = puzzle.maxMoves - moves.length;
  const words = useMemo(() => [puzzle.startWord, ...moves.map(m => m.to)], [moves, puzzle]);
  const routes = useMemo(() => words.map((_, i) => chainRoute(puzzle, words.slice(0, i + 1), hard)), [puzzle, hard, words]);
  const path = routes[moves.length];
  const diamond = won && moves.length <= baseline;
  const originalTarget = completed && baseline !== routes[0]?.length;
  const original = replay ? daily : practice ? null : round;
  const target = useMemo(() => replayGoal(puzzle, original, routes[0]?.length ?? baseline),
    [puzzle, original, routes, baseline]);
  const challenge = target && original ? replayPrompt(target, original) : null;
  const comparison = replay && target && original && completed ? compareReplay(target, original, round) : null;
  const steps = path?.length;
  const prev = routes[moves.length - 1]?.length;
  const hinted = round.hintedAt === current;
  const revealed = round.revealedAt === current;
  const hint = hinted && !completed ? path?.[0] : null;
  const marked = hint ? [...current].flatMap((letter, i) => hint[i] !== letter ? [i] : []) : [];
  const editing = !!draft || position !== null;
  const undoTitle = editing ? "Cancel this edit and keep your chain" : moves.length
    ? "Return to " + moves[moves.length - 1].from + " and get one move back"
    : "Undo becomes available after your first move";
  const canSubmit = position === null && draft.length === length && draft !== current && !completed;
  const edits = [...draft].filter((c, i) => current[i] !== c).length;
  function feedback() {
    if (completed) return won ? "Goal reached!" : "Out of moves";
    if (error) return error;
    if (position !== null) return "Choose a letter to replace " + (draft[position] || current[position]) + ".";
    if (draft) {
      if (draft.length < length) return "Finish typing your word.";
      if (draft === current) return "Change one letter to make a new word.";
      if (edits > (swap.ready ? 2 : 1)) return swap.ready ? "Change one or two letters." : "Change just one letter.";
      return edits === 2 ? "Submit to use Double Swap." : "Submit " + draft + " or edit a tile.";
    }
    if (!path) return "No route in " + left + (left === 1 ? " move." : " moves.") + " Try Undo.";
    if (undone && !hint) return "Undone · +1 move · " + steps + (steps === 1 ? " step to go" : " steps to go");
    if (hint) {
      const prefix = undone ? "Undone. " : "";
      if (revealed) return prefix + "Try " + hint + ".";
      return prefix + "Try tile" + (marked.length === 2 ? "s " : " ") + marked.map(i => i + 1).join(" and ") + ".";
    }
    if (!moves.length && friend) return "Friend’s target · "+friend+" moves"+(requestedHard?" · Hard":"");
    if (!moves.length) return challenge ?? (hard ? "Hard mode · Each move must get closer." : "Change one letter to make a new word.");
    if (steps === 1) return "One move away!";
    const trend = steps === prev ? "Same distance" : steps < prev ? "Closer!" : "Longer route";
    return trend + " · " + steps + " steps to go";
  }
  const tip = hinted && !draft && !revealed ? "Choose a letter or reveal the word."
    : revealed && !draft ? "Tap the marked tile to change it."
    : !path ? (editing ? "Cancel your edit, then undo a move." : "Undo to get back to a playable route.")
    : !moves.length ? "Tap a tile or type the whole word."
    : steps > prev && !editing ? "Try another move or undo this one." : "Green letters match the goal. You can still change them.";
  const assistance = !hintsUsed ? "Unassisted" : hintsUsed + (hintsUsed === 1 ? " nudge" : " nudges")
    + " · " + revealsUsed + (revealsUsed === 1 ? " reveal" : " reveals");
  const newPractice = () => shuffle(puzzle.puzzleIndex);

  function resetInput() {
    setUndone(false);
    setInput(clearInput);
    setError("");
  }

  function commit(next: ChainRound) {
    if (next.moves.length || next.hintsUsed) clock.touch();
    next = { ...next, ...clock.stamp() };
    resetInput();
    setUndone(next.moves.length < moves.length);
    if (practice) {
      saveLocal(practiceSlot, next);
    } else {
      const stored = loadGameState(length);
      if (stored?.date === day && stored.completed) {
        setRound(openChain(puzzle, hard, stored));
        setResult(true);
        return;
      }
      next = recordChain(puzzle, next, routes.some((r, i) => i > 0 && r?.length > routes[i - 1]?.length));
    }
    attempt.update(playFacts(next), next.clockStarted ? next.startTime : undefined);
    if(!practice && next.moves.length) {
      const board=length===4?"4":"5";
      if(next.moves.length===1) count("start",board);
      if(next.completed) {keepResult(next);count("finish",board);}
    }
    setRound(next);
    if (next.completed) { setResult(true); setFresh(true); }
  }

  function undo() {
    if (completed || (!editing && !moves.length)) return;
    if (sound) undoSound();
    if (editing) resetInput();
    else commit(undoChain(round));
  }

  function submit() {
    if (completed || position !== null) return;
    const invalid = chainError(puzzle, round, draft);
    if (invalid) {
      setError(invalid);
      attempt.reject(invalid);
      if (sound) playMorphError();
      return;
    }
    const next = advanceChain(puzzle, round, draft)!;
    commit(next);
    if (sound) {
      if (next.won) playWin();
      else if (next.completed) playLose();
      else playMorphSuccess(!swap.ready && swapState(next).ready);
    }
  }

  function type(key: string) {
    if (completed) return;
    setError("");
    setUndone(false);
    clock.touch();
    if (sound) playKeyPress();
    setInput(value => enterLetter(value, key, current, swap.ready));
  }

  function erase() {
    if (sound && (draft || position !== null)) undoSound();
    setError("");
    setInput(value => backspace(value, current));
  }

  // Let the same input rules handle the hardware keyboard and the touch keys.
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (prior || completed || e.altKey || document.querySelector("dialog[open]")) return;
      if (e.ctrlKey || e.metaKey) {
        if (!e.shiftKey && e.key.toLowerCase() === "z" && (editing || moves.length) &&
            !(e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.matches("input, textarea")))) {
          e.preventDefault();
          if (!e.repeat) undo();
        }
        return;
      }
      if (/^[a-z]$/i.test(e.key)) {
        // After tapping a tile, typing on a physical keyboard gives the draft
        // control of Enter. Tabbing to a button still activates that button.
        if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) e.target.blur();
        type(e.key.toUpperCase());
      }
      else if (e.key === "Backspace") erase();
      else if (e.key === "Escape") resetInput();
      else if (e.key === "Enter" && !e.repeat && draft && !(e.target instanceof HTMLAnchorElement) &&
        !(e.target instanceof HTMLButtonElement && e.target.matches(":focus-visible"))) submit();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });

  function changeHard() {
    if (round.modeLocked || completed) return;
    if (!practice) saveSettings({ ...loadSettings(), hardMode: !hard });
    commit({ ...round, hard: !hard, baseline: diamondTarget(puzzle, !hard) });
  }

  const share = [
    "Morph Chain " + (past ? "Archive #" + number : practice ? "Practice" : "#" + number) + " · " + length + " letters" + (hard ? " · Hard" : ""),
    moves.map(m => getHints(m.to, goal).map(h => h === "match" ? "🟩" : "⬜").join("")).join("\n"),
    (won ? moves.length + " moves" + (diamond ? " · 💎 Diamond" : "") : "Out of moves") + " · " + assistance,
    shareUrl("chain", length),
  ].join("\n");

  const [,updateParams]=useSearchParams();
  function setArchiveLength(n:ChainLength){updateParams(n===5?{length:"5",day}:{day},{replace:true});}
  const title = <div className="chain-heading">
    <span className="game-stamp"><Link2 /></span>
    <h1>Morph Chain</h1>
    <span>{past ? "Archive #"+number : replay ? "Replay" : practice ? "Practice" : "#" + number}</span>
    {past && <Link className="tool" to={"/archive?day=" + day} aria-label="Choose archive date"><CalendarDays /></Link>}
    {practice && !past && <button className="tool" aria-label="New practice puzzle" onClick={newPractice}><Shuffle /></button>}
    <button className="tool" aria-label="How to play" onClick={() => help("chain")}><CircleHelp /></button>
  </div>;
  if (prior) return <main className={"arena chain chain-arena" + (length === 5 ? " bonus" : "")}>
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

  return <main className={"arena chain chain-arena" + (length === 5 ? " bonus" : "")}>
    {title}
    <div className="play-area">
      <section className="board chain-board" aria-label="Chain board">
        <div className="chain-modes">
          {([4, 5] as const).map(n => {
            const saved = loadGameState(n);
            return <button key={n} aria-pressed={length === n} onClick={() => n !== length && (past ? setArchiveLength(n) : switchTo(n, practice))}>
              {!practice && (n === 4 ? "Daily" : "Bonus")} <span>{n} letters</span>
              {!practice && saved?.date === day && saved.won && <Check />}
            </button>;
          })}
        </div>
        <div className="chain-hud">
          <div className="chain-goal"><small><Flag fill="currentColor" /> Goal</small><b>{goal}</b></div>
          <div><b key={left} className={left <= 2 && !completed ? "warning" : ""}>{left}</b>{left === 1 ? "move" : "moves"} left</div>
          <div title={originalTarget ? "Target when you finished" : "Shortest route for this mode"} aria-label={"Diamond target " + baseline + " moves"}>
            <b><Gem fill="var(--gold)" />{baseline}</b>{originalTarget ? "old target" : "best route"}
          </div>
        </div>
        <ChainTrail words={words} goal={goal} />
        <div key={current} aria-label={"Current word " + current} className={"letter-tray " + (error ? "shake" : "")}>
          {[...current].map((letter, i) => {
            const changed = draft[i] && draft[i] !== letter;
            const match = letter === goal[i];
            const clue = marked.includes(i) && !changed;
            const color = changed ? "edited" : draft && !draft[i] ? "ghost" : match ? "match" : "miss";
            return <button key={i} aria-label={"Tile " + (i + 1) + ", " + (draft[i] || letter) +
              (match && !changed ? ", matches goal" : "") + (clue ? ", try changing this tile" : "")}
              aria-pressed={i === position} disabled={completed}
              className={"letter " + color + (clue ? " clue" : "")}
              onClick={() => {
                setError("");
                setUndone(false);
                clock.touch();
                if (sound) playTileFocus();
                setInput(value => chooseTile(value, i, current, swap.ready));
              }}>
              <span key={draft[i] || letter}>{draft[i] || letter}</span>
            </button>;
          })}
        </div>
        <div className="chain-message" role="status">
          <div className={error || (!completed && !path) ? "warning" :
            !draft && !hinted && !undone && steps < prev && position === null ? "closer" : ""}>{feedback()}</div>
          {!completed && (length === 5 ? <small className={"swap " + (swap.ready ? "ready" : "")}>
            <Zap />Double Swap {swap.ready ? "ready · change up to 2" : swap.spent ? "used" : "· " + moves.length + "/3 moves"}
          </small> : <small>{tip}</small>)}
        </div>
        {completed ? <button className="primary" onClick={() => setResult(true)}>View results <ChevronRight /></button> : <>
          <div className="actions">
            <button className="subtle" onClick={undo} title={undoTitle} disabled={!editing && !moves.length}>
              {editing ? <><X /> Cancel</> : <><Undo2 /> Undo</>}
            </button>
            <button className={"subtle" + (hinted ? " show-word" : "")}
              onClick={() => { if (sound) hintSound(); commit(askForHelp(puzzle, round, practice && !past)); }}
              disabled={!path || revealed || (!hinted && (!practice || past) && hintsUsed >= NUDGES)}>
              {hinted ? <Eye /> : <Lightbulb />}
              {revealed ? "Shown" : hinted ? "Reveal" : practice && !past ? "Nudge" : "Nudge " + (NUDGES - hintsUsed)}
            </button>
            <button className="primary" onClick={submit} disabled={!canSubmit}>Submit <ArrowRight /></button>
          </div>
          <div className="keyboard" aria-label="On-screen keyboard">
            {keyboard.map((row, i) => <div key={row}>
              {i === 2 && <button onClick={() => { if (sound && (draft || position !== null)) undoSound(); resetInput(); }} className="wide" aria-label="Clear input">Clear</button>}
              {[...row].map(k => <button key={k} onClick={() => type(k)}>{k}</button>)}
              {i === 2 && <button onClick={erase} className="wide" aria-label="Backspace"><Delete /></button>}
            </div>)}
          </div>
        </>}
      </section>
      <div className="chain-options">
        <button className="hard" role="switch" aria-checked={hard} disabled={round.modeLocked || completed}
          onClick={changeHard} title="Every move must bring you closer. Choose before your first move or nudge.">
          <i /> Hard mode
        </button>
        <button className="subtle" onClick={() => switchTo(length, !practice)}>
          {practice ? "Back to today" : "Practice"} <ArrowRight />
        </button>
      </div>
      <ChainHistory words={words} goal={goal} remaining={steps} completed={completed} />
    </div>
    {completed && result && <Result game="chain" won={won} diamond={diamond}
      title={!won ? "Out of moves" : diamond ? "Diamond chain!" :
        practice ? "Chain complete!" : length === 4 ? "Daily complete!" : "Bonus complete!"}
      summary={(won ? "Solved in " + moves.length + (originalTarget ? " moves · Original target " : " moves · Best ") + baseline : "One route to " + goal) +
        (past ? " · Archive" : practice ? " · Practice" : "")} info={{board:length===4?"4":"5",day,daily:!practice,past,score:moves.length,won,hard,targetHard:requestedHard,target:friend}} share={share} awards={practice ? [] : round.awards} fresh={fresh} close={() => { setResult(false); setFresh(false); }}>
      <b className="assistance">{assistance}</b>
      {comparison && <p className="replay-note">{comparison}</p>}
      <p className="example">{(won ? words : [puzzle.startWord, ...(routes[0] ?? [])]).join(" → ")}</p>
      {!practice && <NextDaily day={day} current={length} won={won} />}
      {past && <button className="primary" onClick={()=>switchTo(length,false)}>Play today’s Chain</button>}
      {practice && !past && <button className="primary" onClick={newPractice}><Shuffle /> New practice puzzle</button>}
      <button className="subtle replay-button" onClick={() => shuffle(puzzle.puzzleIndex, true)}>
        <RotateCcw /><span>{past ? "Replay this board" : practice ? "Play again" : "Replay in practice"}
          {!practice && challenge && <small>{challenge}</small>}</span>
      </button>
    </Result>}
  </main>;
}
