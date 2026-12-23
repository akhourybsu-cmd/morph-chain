import { localData } from "@/lib/localData";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, CircleHelp, Copy, Flame, Grid2X2,
  Link2, Medal, Moon, UserRound, Cloud, CloudOff, Settings, Share2, Shuffle, Star, Sun, Trophy, Volume2, VolumeX, X,
} from "lucide-react";
import { loadGameState, loadStats } from "@/lib/storage";
import { loadGridGameState, loadGridStats } from "@/lib/gridStorage";
import { BadgeFiles, BadgeShelf, RoundBadges, SaveStatus } from "./Badges";
import { Medallion } from "./Artwork";
import { Lesson } from "./Lesson";
import { ColorScale } from "./ColorScale";
import { COLOR_MOVES, LAYER_BONUS, medalScores } from "@/lib/grid/colors";
import { MEDAL_CONFIGS } from "@/lib/gridAchievements";
import { liveStreak } from "@/lib/records";

export type Game = "chain" | "grid";
export type PlayProps = {
  day: string;
  number: number;
  sound: boolean;
  help: (game: Game) => void;
};

export function Header({ dark, sound, onDark, onSound, onStats, onSettings, onAccount, signedIn, waiting }: {
  onAccount: () => void; signedIn: boolean; waiting: boolean;
  dark: boolean; sound: boolean; onDark: () => void; onSound: () => void; onStats: () => void; onSettings: () => void;
}) {
  const home = useLocation().pathname === "/";
  return <header className="mast">
    <div className="mast-inner">
      <Link to="/" className="logo" aria-label="Morph Games home">
        {!home && <ArrowLeft className="back" />}
        <img src="/morph.svg" width="46" height="40" alt="" />MORPH
      </Link>
      <div className="tools">
        <button className={"tool player-button" + (signedIn ? " connected" : "")} onClick={onAccount}
          aria-label={signedIn ? "Your account" : "Sign in or create account"} aria-haspopup="dialog">
          {waiting ? <CloudOff /> : signedIn ? <Cloud /> : <UserRound />}<span>{signedIn ? "Account" : "Sign in"}</span>
        </button>
        <button onClick={onStats} className="tool stats-button" aria-label="Stats and achievements">
          <Trophy size={20} /><span>Stats</span>
        </button>
        <button className="tool" onClick={onSound} aria-label={sound ? "Mute sound" : "Enable sound"}>
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button className="tool" onClick={onDark} aria-label={dark ? "Use light theme" : "Use dark theme"}>
          {dark ? <Sun /> : <Moon />}
        </button>
        <button className="tool" onClick={onSettings} aria-haspopup="dialog" aria-label="Settings"><Settings /></button>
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

export function Rules({ game, close, classic = false }: { game: Game; close: () => void; classic?: boolean }) {
  const chain = game === "chain";
  return <Modal title={chain ? "How to play Chain" : "How to play Grid"} close={close} accent={game}>
    <div className="rules">
      {chain ? <>
        <Lesson game="chain" />
        <h3>Reach the goal word</h3>
        <p>Play the four-letter daily or try the five-letter bonus. Change one letter per move. Tap a tile and choose its replacement, or type the whole word. Each word must be new to your chain. Invalid guesses cost nothing.</p>
        <details><summary>Routes, hints & Hard mode</summary>
        <h3>Find a route</h3>
        <p>Green letters match the goal. Sometimes you’ll need to change one to get closer. The step count tracks the shortest route you can still take. Tap the chain to see every move.</p>
        <h3>Earn a Double Swap</h3>
        <p>On the five-letter board, three single changes earn you one move that changes two letters. Save it until you need it. Tap and replace each letter, then submit once. Undo restores the previous word and charge until the round ends.</p>
        <h3>Ask for a nudge</h3>
        <p>Each daily puzzle gives you three nudges. A nudge highlights which tiles to change. Tap Reveal to see the word for that same nudge. Undo won’t refund a nudge.</p>
        <h3>Go for Diamond</h3>
        <p>Match the best route for your mode to earn a Diamond. It includes any Double Swap you can earn. Win without a nudge for an Unassisted solve. You can earn both in one game. Win either length to keep your Chain streak. Each day counts once.</p>
        <p>Choose Hard mode before your first move or nudge. Each move must shorten the distance to the goal measured in single-letter changes, even when using a Double Swap. A loss or a regular win ends a Hard mode streak.</p>
        </details>
      </> : !classic ? <>
        <Lesson game="grid" />
        <h3>{COLOR_MOVES} moves to score as high as you can</h3>
        <p>Drag or tap at least four neighboring letters to make a word. Diagonals count. Use each tile once per word and each word once per game. Backtrack to edit. Invalid words cost nothing. Each tile step scores a point. Complete a layer for {LAYER_BONUS} more.</p>
        <details><summary>Color steps, layers & medals</summary>
        <div className="example color-example"><ColorScale /></div>
        <h3>One point per color step</h3>
        <p>Every letter you use raises its tile by one level. The letters shift after each word. Colors repeat after six steps and the numbers keep climbing. Trace a valid word to preview its points.</p>
        <h3>Fill a layer for +{LAYER_BONUS}</h3>
        <p>Get all 25 tiles to level 1 for a bonus. Do it again at level 2, then 3 and beyond. Tiles already ahead count toward future layers.</p>
        <p>Words of 5, 6 or 7+ letters raise 1, 2 or 3 extra tiles outside your path, starting with the lowest levels. Each lightning tile advances twice and shuffles its row.</p>
        <h3>Beat your best</h3>
        <p>Finish all {COLOR_MOVES} moves to keep your streak and bank your highest medal. Earn bronze at {medalScores.bronze}, silver at {medalScores.silver}, gold at {medalScores.gold} or platinum at {medalScores.platinum}. You get three hints. Repeat shows the same hint again. Finish without hints for Freehand.</p>
        </details>
      </> : <>
        <div className="example tier-key"><i>1</i> Fresh <ArrowRight /><i>2</i> Charged <ArrowRight /><i>3</i> Max</div>
        <h3>Classic Grid · Max all 25 tiles in 20 moves</h3>
        <p>Drag or tap to connect at least four neighboring letters. Diagonals count. Don’t use a tile twice in one word or play the same word twice. Backtrack to shorten your path, then submit.</p>
        <p>Every tile you use goes up one tier until it reaches purple. Letters on and around your path can change. A maxed tile is still playable.</p>
        <h3>Trigger a cascade</h3>
        <p>Words of 5, 6 or 7+ letters charge 1, 2 or 3 extra tiles outside your path when available. Use a lightning tile to remix its row and add 20 points.</p>
        <h3>Chase a medal</h3>
        <p>Win in 8 moves for platinum, 12 for gold, 15 for silver or 20 for bronze. Three daily hints reveal useful paths. Submit only when you’re ready.</p>
        <p>Four through seven letters earn 20, 40, 65 or 95 points, then 15 per extra letter. Each J, Q, X, Z, K or V adds 10% of base points. Each changed side neighbor adds one.</p>
      </>}
      <p className="muted">Speed badges start timing on your first letter, tile or hint. Practice leaves daily records intact. Dailies reset at midnight Eastern.</p>
      <button className="primary" onClick={close}>Got it <Check /></button>
    </div>
  </Modal>;
}

export function Stats({ day, close, account, player }: {
  day: string; close: () => void; account: () => void; player: string | null;
}) {
  const [game, setGame] = useState<Game>(useLocation().pathname === "/grid" ? "grid" : "chain");
  const chain = game === "chain";
  const c = loadStats();
  const g = loadGridStats();
  const [, setVersion] = useState(0);
  useEffect(() => {
    const refresh = () => setVersion(v => v + 1);
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  const streak = chain ? liveStreak(c.lastWinDate ?? c.lastPlayedDate, c.overall.currentStreak, day)
    : liveStreak(g.lastWinDate, g.streakDays, day);
  return <Modal title="Your stats" close={close} accent={game}>
    <div className="tabs full">
      <button aria-pressed={chain} onClick={() => setGame("chain")}>Morph Chain</button>
      <button aria-pressed={!chain} onClick={() => setGame("grid")}>Morph Grid</button>
    </div>
    <button className="stats-player" onClick={account}><UserRound />{player || "Sign in or create an account to sync"}<ArrowRight /></button>
    <div className="stat-cells">
      <div><b>{chain ? c.overall.won : g.gamesCompleted}</b>{chain ? "Wins" : "Finishes"}</div>
      <div><b><Flame size={19} />{streak}</b>Day streak</div>
      <div><b>{chain ? c.overall.maxStreak : g.maxStreakDays}</b>Best streak</div>
    </div>
    <p className="muted breakdown">{chain
      ? "Daily wins " + c.byLength[4].won + " · Bonus wins " + c.byLength[5].won
      : "Words played " + g.totalWordsAllGames + " · Best layers " + g.bestColorLayers}</p>
    <div className="stats-detail">{chain
      ? <><span>{c.overall.played} played</span><span>{c.overall.played ? Math.round(100 * c.overall.won / c.overall.played) + "%" : "—"} win rate</span>
        <span>{c.overall.hardModeStreak} hard streak</span></>
      : <><span>{g.gamesPlayed} started</span><span>Longest · {g.longestWord || "—"}</span>
        <span>{g.totalPowerUses} lightning</span></>}
    </div>
    {!chain && <>
      <h3 className="badge-head">Lifetime medals <span>Color best · {g.bestColorScore || "—"}</span></h3>
      <div className="medal-track">
        {(["platinum", "gold", "silver", "bronze"] as const).map(key =>
          <div key={key}><Medal />{MEDAL_CONFIGS[key].label}<b>{g.medals[key]}</b></div>)}
      </div>
      {!!g.bestMoves && <p className="muted breakdown">Classic best · {g.bestMoves} moves · {g.bestScore} pts</p>}
    </>}
    <BadgeShelf key={game} game={game} stats={c} streak={streak} day={day} />
    {(!player || localData.isTemporary()) && <SaveStatus />}
    <BadgeFiles day={day} refresh={() => setVersion(v => v + 1)} />
    <div className="stats-help">
      <Link to="/support" onClick={close}>Help</Link>
      <Link to="/privacy" onClick={close}>Privacy policy</Link>
    </div>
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
      {results.every(Boolean) ? "Daily duo!" : "Today’s puzzles complete"}
    </Link>}
    {next >= 0 && <Link className="primary" to={next === 0 ? "/chain" : "/grid"}>
      {next === 0 ? "Play the 4-letter daily" : "Play Morph Grid"} <ArrowRight />
    </Link>}
    {bonus && <Link className={next === -1 ? "primary" : "subtle"} to="/chain?length=5">
      <Star /> Try the 5-letter bonus
    </Link>}
  </>;
}

export function Result({ game, won, title, summary, share, awards, fresh = false, diamond = false, children, close }: {
  game: Game; won: boolean; title: string; summary: string; share: string; awards?: string[]; fresh?: boolean; diamond?: boolean;
  children: ReactNode; close: () => void;
}) {
  const [copy, setCopy] = useState<"ready" | "copied" | "manual">("ready");
  async function shareResult() {
    try {
      if (navigator.share) return await navigator.share({ text: share });
      await navigator.clipboard.writeText(share);
      setCopy("copied");
    } catch (e) {
      if (!(e instanceof Error && (e.name === "AbortError" || /cancel/i.test(e.message)))) setCopy("manual");
    }
  }
  return <Modal title={title} accent={game} close={close}>
    <div className={"result" + (awards?.length ? " with-awards" : "")}>
      {won && <Medallion grid={game === "grid"} diamond={diamond} fresh={fresh} />}
      <p className="result-copy">{summary}</p>
      <RoundBadges game={game} awards={awards} fresh={fresh} />
      {(localData.isTemporary() || (fresh && !!awards?.length)) && <SaveStatus />}
      {children}
      <button className="subtle share" onClick={shareResult}>
        {copy === "copied" ? <><Copy /> Copied</> : <><Share2 /> Share result</>}
      </button>
      {copy === "manual" && <textarea aria-label="Copy your result" readOnly value={share} onFocus={e => e.target.select()} />}
    </div>
  </Modal>;
}
