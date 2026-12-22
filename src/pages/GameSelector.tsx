import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, CircleHelp, Clock3, Play, Star, Trophy } from "lucide-react";
import { fromZonedTime } from "date-fns-tz";
import { CoverArt } from "@/components/play/CoverArt";
import type { Game, PlayProps } from "@/components/play/Club";
import { loadGameState } from "@/lib/storage";
import { loadGridGameState } from "@/lib/gridStorage";

function ResetClock({ day }: { day: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const tomorrow = new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10);
  const midnight = fromZonedTime(tomorrow + "T00:00:00", "America/New_York");
  const left = Math.max(0, Math.ceil((midnight.getTime() - now) / 1000));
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
        <p>{chain ? "Change one letter at a time to reach the goal word." :
          "Connect letters to power up every tile on a shifting grid."}</p>
      </div>
      <span className="primary box-button"><Play fill="currentColor" />{status}{status === "Play" && (chain ? " Chain" : " Grid")}</span>
    </Link>
    <button aria-label={"How to play " + name} className="box-help" onClick={help}><CircleHelp /></button>
  </article>;
}

export default function GameSelector({ day, number, help }: PlayProps) {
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
      <h1>Today’s <span>games<svg viewBox="0 0 184 18" aria-hidden="true">
        <path d="M4 13Q68-3 179 9Q102 6 36 15" stroke="#ffd653" fill="#ffd653" strokeWidth="5" strokeLinecap="round" />
      </svg></span></h1>
    </div>
    <section className="game-boxes" aria-label="Select a game">
      <Box game="chain" status={daily?.completed ? "View results" : daily?.moves?.length ? "Resume" : "Play"}
        help={() => help("chain")} to="/chain" />
      <Box game="grid" status={grid?.isEnded ? "View results" : grid?.moves ? "Resume" : "Play"}
        help={() => help("grid")} to="/grid" />
    </section>
    <div className="daily-bar">
      <div className="daily-stars"><Trophy className="cup" />
        <b>{count === 2 ? "Daily sweep!" : "Daily progress"}</b>
        <div className="stars">
          {stars.map((won, i) => <Link key={i} to={["/chain", "/grid"][i]}
            aria-label={["4-letter Chain", "Grid"][i] + (won ? " solved" : " unsolved")}
            title={["4-letter Chain", "Grid"][i]}>
            <Star className={won ? "gold" : ""} /></Link>)}
        </div>
        <span>{count}/2</span>
        <Link className="bonus-link" to="/chain?length=5" title="5-letter Morph Chain"
          aria-label={"5-letter bonus " + (bonus?.won ? "solved" : "unsolved")}>
          <Star fill={bonus?.won ? "var(--gold)" : "none"} />
          {bonus?.completed ? "Bonus" : bonus?.moves?.length ? "Resume bonus" : "5-letter bonus"}
        </Link>
      </div>
      <ResetClock day={day} />
    </div>
  </main>;
}
