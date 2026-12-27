import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, CircleHelp, Clock3, Play, Star, Trophy, Users, Share2, History, BookOpen } from "lucide-react";
import { nextResetTime } from "@/lib/dateUtils";
import { KidsToggle } from "@/components/play/Header";
import { CoverArt } from "@/components/play/CoverArt";
import type { Game, PlayProps } from "@/components/play/Club";
import { loadGameState } from "@/lib/storage";
import { loadGridGameState } from "@/lib/gridStorage";

const Duo = lazy(() => import("@/components/play/Sharing").then(module => ({ default: module.Duo })));

function ResetClock({ day }: { day: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const midnight = nextResetTime(day);
  const left = Math.max(0, Math.ceil((midnight - now) / 1000));
  const hms = [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60];
  return <div className="countdown" title="New puzzles at midnight Eastern">
    <Clock3 />New puzzles in <b>{hms.map(n => String(n).padStart(2, "0")).join(":")}</b>
  </div>;
}

function Box({ game, status, help, to }: { game: Game; status: string; help: () => void; to: string }) {
  const chain = game === "chain";
  const name = chain ? "Morph Chain" : "Morph Grid";
  return <article className={"game-box " + game}>
    <Link to={to} className="box-link" aria-label={status + " " + name}>
      <div className="illustration"><CoverArt chain={chain} /></div>
      <div className="box-text">
        <h2>{name}</h2>
        <p>{chain ? "Change one letter at a time to climb the word ladder." :
          "Trace words and build layers of color in 15 moves."}</p>
      </div>
      <span className="primary box-button"><Play fill="currentColor" />{status}{status === "Play" && (chain ? " Chain" : " Grid")}</span>
    </Link>
    <button aria-label={"How to play " + name} className="box-help" onClick={help}><CircleHelp /></button>
  </article>;
}

export default function GameSelector({ day, number, help }: PlayProps) {
  const [, refresh] = useState(0);
  useEffect(() => {
    const reload = () => refresh(v => v + 1);
    window.addEventListener("storage", reload);
    return () => window.removeEventListener("storage", reload);
  }, []);
  const [daily, bonus] = ([4, 5] as const).map(n => loadGameState(n)).map(s => s?.date === day ? s : null);
  const grid = loadGridGameState(day);
  const stars = [daily?.won, grid?.isWin];
  const count = stars.filter(Boolean).length;
  const date = new Date(day).toLocaleDateString("en-US", {
    timeZone: "UTC", weekday: "long", month: "long", day: "numeric",
  });
  return <main className="home">
    <div className="intro">
      <div className="date"><CalendarDays />{date}<span>•</span> Puzzle #{number}</div>
      <h1 aria-label="Today’s free daily word games">Today’s <span>games<svg viewBox="0 0 184 18" aria-hidden="true">
        <path d="M4 13Q68-3 179 9Q102 6 36 15" stroke="#ffd653" fill="#ffd653" strokeWidth="5" strokeLinecap="round" />
      </svg></span></h1>
    </div>
    <section className="game-boxes" aria-label="Select a game">
      <Box game="chain" status={daily?.completed ? "View results" : daily?.modeLocked || daily?.moves?.length || daily?.hintsUsed ? "Resume" : "Play"}
        help={() => help("chain")} to="/chain" />
      <Box game="grid" status={grid?.isEnded ? "View results" : grid?.moves || grid?.hintsUsed ? "Resume" : "Play"}
        help={() => help("grid")} to="/grid" />
    </section>
    <div className="daily-bar">
      <div className="daily-stars"><Trophy className="cup" />
        <b>{count === 2 ? "Daily duo!" : "Daily progress"}</b>
        <div className="stars">
          {stars.map((won, i) => <Link key={i} to={["/chain", "/grid"][i]}
            aria-label={["4-letter Chain", "Grid"][i] + (won ? " finished" : " unfinished")}
            title={["4-letter Chain", "Grid"][i]}>
            <Star className={won ? "gold" : ""} /></Link>)}
        </div>
        <span>{count}/2</span>
        <Link className="bonus-link" to="/chain?length=5" title="5-letter Morph Chain"
          aria-label={"5-letter bonus " + (bonus?.won ? "solved" : "unsolved")}>
          <Star fill={bonus?.won ? "var(--gold)" : "none"} />
          {bonus?.completed ? "Bonus" : bonus?.modeLocked || bonus?.moves?.length || bonus?.hintsUsed ? "Resume bonus" : "5-letter bonus"}
        </Link>
      </div>
      <ResetClock day={day} />
    </div>
    {count===2 && <Suspense fallback={null}><Duo day={day}/></Suspense>}
    <nav className="discovery-links" aria-label="Explore Morph Games">
      <Link to="/archive"><History/>Archive</Link>
      <Link to="/friends"><Users/>Friends</Link>
      <Link to="/share"><Share2/>Share</Link>
      <Link to="/how-to-play"><BookOpen/>Guide</Link>
      <Link to="/strategy" className="wide-link">Strategy</Link>
      <KidsToggle />
    </nav>
  </main>;
}
