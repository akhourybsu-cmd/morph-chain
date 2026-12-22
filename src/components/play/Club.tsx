import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Award, CalendarDays, Check, CircleHelp, Copy, Flame, Grid2X2,
  Link2, LockKeyhole, Medal, Moon, Share2, Shuffle, Star, Sun, Trophy, Volume2, VolumeX, X,
} from "lucide-react";
import { loadGameState, loadStats } from "@/lib/storage";
import { loadGridGameState, loadGridStats } from "@/lib/gridStorage";
import { CHAIN_ACHIEVEMENTS, getChainAchievements } from "@/lib/chainAchievements";
import { GRID_ACHIEVEMENTS, getGridAchievements, MEDAL_CONFIGS } from "@/lib/gridAchievements";
import { localData } from "@/lib/localData";
import { liveStreak } from "@/lib/records";

export type Game = "chain" | "grid";
export type PlayProps = {
  day: string;
  number: number;
  sound: boolean;
  help: (game: Game) => void;
};

export function Header({ dark, sound, onDark, onSound, onStats }: {
  dark: boolean; sound: boolean; onDark: () => void; onSound: () => void; onStats: () => void;
}) {
  const home = useLocation().pathname === "/";
  return <header className="mast">
    <div className="mast-inner">
      <Link to="/" className="logo" aria-label="Morph Games home">
        {!home && <ArrowLeft className="back" />}
        <img src="/morph.svg" width="46" height="40" alt="" />MORPH
      </Link>
      <div className="tools">
        <button onClick={onStats} className="tool stats-button" aria-label="Stats and achievements">
          <Trophy size={20} /><span>Stats</span>
        </button>
        <button className="tool" onClick={onSound} aria-label={sound ? "Mute sound" : "Enable sound"}>
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button className="tool" onClick={onDark} aria-label={dark ? "Use light theme" : "Use dark theme"}>
          {dark ? <Sun /> : <Moon />}
        </button>
      </div>
    </div>
  </header>;
}

export function Modal({ title, children, close, accent }: {
  title: string; children: ReactNode; close: () => void; accent: Game;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog ref={ref} aria-label={title} className={"modal " + accent} onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="modal-inside">
      <div className="modal-title">
        <h2>{title}</h2><button className="tool" aria-label="Close" onClick={close}><X /></button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function Rules({ game, close }: { game: Game; close: () => void }) {
  const chain = game === "chain";
  return <Modal title={chain ? "How to play Chain" : "How to play Grid"} close={close} accent={game}>
    <div className="rules">
      {chain ? <>
        <div className="example">COLD → CO<b>R</b>D → C<b>A</b>RD → <b>W</b>ARD → WAR<b>M</b></div>
        <h3>Reach the goal word</h3>
        <p>Play the four-letter daily or try the five-letter bonus. Change one letter per move. Tap a tile and choose its replacement, or type the whole word. Each word must be new to your chain. Invalid guesses cost nothing.</p>
        <h3>Find a route</h3>
        <p>Green letters match the goal. Sometimes you’ll need to change one to get closer. The step count tracks the shortest route you can still take. Tap the chain to see every move.</p>
        <h3>Earn a Double Swap</h3>
        <p>On the five-letter board, three single changes earn you one move that changes two letters. Save it until you need it. Tap and replace each letter, then submit once. Undo restores the previous word and charge until the round ends.</p>
        <h3>Ask for a nudge</h3>
        <p>Each daily puzzle gives you three nudges. A nudge highlights which tiles to change. Tap Reveal to see the word for that same nudge. Undo won’t refund a nudge.</p>
        <h3>Go for Diamond</h3>
        <p>Match the best route for your mode to earn a Diamond. It includes any Double Swap you can earn. Win without a nudge for an Unassisted solve. You can earn both in one game.</p>
        <p>Choose Hard mode before your first move. Each move must shorten the distance to the goal measured in single-letter changes, even when using a Double Swap.</p>
      </> : <>
        <div className="example tier-key"><i>1</i> Fresh <ArrowRight /><i>2</i> Charged <ArrowRight /><i>3</i> Max</div>
        <h3>Max out all 25 tiles in 20 moves</h3>
        <p>Drag or tap to connect at least four neighboring letters. Diagonals count. Don’t use a tile twice in one word or play the same word twice. Backtrack to shorten your path, then submit.</p>
        <p>Every tile you use goes up one tier until it reaches purple. Letters on and around your path can change. A maxed tile is still playable.</p>
        <h3>Trigger a cascade</h3>
        <p>Words of 5, 6 or 7+ letters charge 1, 2 or 3 extra tiles outside your path when available. Use a lightning tile to remix its row and add 20 points.</p>
        <h3>Chase a medal</h3>
        <p>Win in 8 moves for platinum, 12 for gold, 15 for silver or 20 for bronze. Three daily hints reveal useful paths. Submit only when you’re ready.</p>
        <p>Four through seven letters earn 20, 40, 65 or 95 points, then 15 per extra letter. Each J, Q, X, Z, K or V adds 10% of base points. Each changed side neighbor adds one.</p>
      </>}
      <p className="muted">Both games use the TWL06 word list. Practice gives unlimited hints and leaves daily results and streaks untouched. New puzzles arrive at midnight Eastern.</p>
      <button className="primary" onClick={close}>Got it <Check /></button>
    </div>
  </Modal>;
}

export function Stats({ day, close }: { day: string; close: () => void }) {
  const [game, setGame] = useState<Game>(useLocation().pathname === "/grid" ? "grid" : "chain");
  const chain = game === "chain";
  const c = loadStats();
  const g = loadGridStats();
  const unlocked = chain ? getChainAchievements() : getGridAchievements();
  const badges = Object.values(chain ? CHAIN_ACHIEVEMENTS : GRID_ACHIEVEMENTS)
    .filter(b => !["position_specialist", "triple_threat"].includes(b.id) || unlocked.includes(b.id))
    .sort((a, b) => Number(unlocked.includes(b.id)) - Number(unlocked.includes(a.id)));
  const streak = chain ? liveStreak(c.lastWinDate ?? c.lastPlayedDate, c.overall.currentStreak, day)
    : liveStreak(g.lastWinDate, g.streakDays, day);
  return <Modal title="Your stats" close={close} accent={game}>
    <div className="tabs full">
      <button aria-pressed={chain} onClick={() => setGame("chain")}>Morph Chain</button>
      <button aria-pressed={!chain} onClick={() => setGame("grid")}>Morph Grid</button>
    </div>
    <div className="stat-cells">
      <div><b>{chain ? c.overall.won : g.gamesCompleted}</b>Wins</div>
      <div><b><Flame size={19} />{streak}</b>Day streak</div>
      <div><b>{chain ? c.overall.maxStreak : g.maxStreakDays}</b>Best streak</div>
    </div>
    <p className="muted">{chain
      ? c.byLength[4].won + " four-letter daily wins · " + c.byLength[5].won + " five-letter bonus wins"
      : g.totalWordsAllGames + " words · Best finish " + (g.bestMoves ? g.bestMoves + " moves" : "—")}</p>
    {!chain && <>
      <h3 className="badge-head">Medals <span>Best score · {g.bestScore || "—"}</span></h3>
      <div className="medal-track">
        {(["platinum", "gold", "silver", "bronze"] as const).map(key =>
          <div key={key}><Medal />{MEDAL_CONFIGS[key].label}<b>{g.medals[key]}</b></div>)}
      </div>
    </>}
    <h3 className="badge-head">Achievements <span>{badges.filter(b => unlocked.includes(b.id)).length} / {badges.length}</span></h3>
    {badges.map(b => <div className="badge-row" key={b.id}>
      {unlocked.includes(b.id) ? <Award className="earned" /> : <LockKeyhole />}
      <div><strong>{b.title}</strong><p>{b.description}</p></div>
    </div>)}
    <p className="muted">{localData.isTemporary() ? "Storage is unavailable. Progress in this tab may be lost on reload." :
      "Daily results on this device. Win either Chain length to keep your Chain streak."}</p>
  </Modal>;
}

export function RoundTitle({ game, number, practice, change, newRound, help }: {
  game: Game; number: number; practice: boolean; change: (value: boolean) => void;
  newRound: () => void; help: () => void;
}) {
  const chain = game === "chain";
  return <div className="round-title">
    <div className="game-name">
      <span className="game-stamp">{chain ? <Link2 /> : <Grid2X2 />}</span>
      <h1><span>Morph </span>{chain ? "Chain" : "Grid"}</h1>
      <button aria-label="How to play" onClick={help} className="help"><CircleHelp /></button>
    </div>
    <div className="mode-row">
      <div className="tabs">
        <button aria-pressed={!practice} onClick={() => change(false)}><CalendarDays /> Daily #{number}</button>
        <button aria-pressed={practice} onClick={() => change(true)}>Practice</button>
      </div>
      {practice && <button className="tool" onClick={newRound} aria-label="New practice puzzle"><Shuffle /></button>}
    </div>
  </div>;
}

export function NextDaily({ day, current, won }: { day: string; current: 4 | 5 | "grid"; won: boolean }) {
  const grid = loadGridGameState(day);
  function outcome(length: 4 | 5) {
    if (current === length) return won;
    const state = loadGameState(length);
    return state?.date === day && state.completed ? state.won : null;
  }
  const results = [outcome(4), current === "grid" ? won : grid?.isEnded ? grid.isWin : null];
  const next = results.indexOf(null);
  const bonus = outcome(5) === null;
  return <>
    {next === -1 && <Link to="/" className="daily-finish">
      {results.map((solved, i) => <Star key={i} fill={solved ? "currentColor" : "none"} />)}
      {results.every(Boolean) ? "Daily sweep!" : "Today’s puzzles complete"}
    </Link>}
    {next >= 0 && <Link className="primary" to={next === 0 ? "/chain" : "/grid"}>
      {next === 0 ? "Play the 4-letter daily" : "Play Morph Grid"} <ArrowRight />
    </Link>}
    {bonus && <Link className={next === -1 ? "primary" : "subtle"} to="/chain?length=5">
      <Star /> Try the 5-letter bonus
    </Link>}
  </>;
}

export function Result({ game, won, title, summary, share, awards, children, close }: {
  game: Game; won: boolean; title: string; summary: string; share: string; awards?: string[];
  children: ReactNode; close: () => void;
}) {
  const [copy, setCopy] = useState<"ready" | "copied" | "manual">("ready");
  async function shareResult() {
    try {
      if (navigator.share) return await navigator.share({ text: share });
      await navigator.clipboard.writeText(share);
      setCopy("copied");
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError")) setCopy("manual");
    }
  }
  const catalog = game === "chain" ? CHAIN_ACHIEVEMENTS : GRID_ACHIEVEMENTS;
  return <Modal title={title} accent={game} close={close}>
    <div className="result">
      {won && <div className="trophy"><Star /><Trophy /><Star /></div>}
      <p className="result-copy">{summary}</p>
      {!!awards?.length && <details className="prizes">
        <summary><Award size={19} />{awards.length === 1 ? "1 new achievement" : awards.length + " new achievements"}</summary>
        <p>{awards.map(id => catalog[id]?.title).filter(Boolean).join(" · ")}</p>
      </details>}
      {children}
      <button className="subtle share" onClick={shareResult}>
        {copy === "copied" ? <><Copy /> Copied</> : <><Share2 /> Share result</>}
      </button>
      {copy === "manual" && <textarea aria-label="Copy your result" readOnly value={share} onFocus={e => e.target.select()} />}
    </div>
  </Modal>;
}
