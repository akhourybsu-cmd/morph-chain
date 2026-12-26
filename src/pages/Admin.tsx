import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { QueryClient, QueryClientProvider, keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, Grid2X2, Link2, LogIn, Minus, RefreshCw } from "lucide-react";
import { getEasternDateString } from "@/lib/dateUtils";
import { setSkipsCounts, skipsCounts } from "@/lib/engagement";
import { edition } from "@/lib/links";
import {
  chainOutcomes, change, duration, each, gridOutcomes, loadReport, NotAdmin, percent,
  type Bucket, type GameFilter, type Report,
} from "@/lib/admin";
import "@/admin.css";

const queries = new QueryClient();
const periods = [7, 30, 90] as const;
const games: { id: GameFilter; label: string }[] = [
  { id: "all", label: "Both games" }, { id: "chain", label: "Chain" }, { id: "grid", label: "Grid" },
];
const lengths: { id: "4" | "5"; label: string }[] = [{ id: "4", label: "4 letters" }, { id: "5", label: "5 letters" }];
const boardName = { "4": "Chain · 4 letters", "5": "Chain · 5 letters", grid: "Grid" };
const modeName: Record<string, string> = { daily: "Daily puzzle", practice: "Practice", archive: "Archive", replay: "Replay" };
const sourceName: Record<string, string> = {
  direct: "Direct or unknown", x: "X", duckduckgo: "DuckDuckGo", tiktok: "TikTok", youtube: "YouTube",
  dailyguessinggames: "Daily Guessing Games", dlehunt: "Dle Hunt", challenge: "Shared challenge", result: "Shared result",
  story: "Story card", friends: "Friend groups", calendar: "Calendar reminder", duo: "Two-player link", weekly: "Weekly recap",
  badge: "Shared badge", streak: "Shared streak", other: "Other sites",
};
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const title = (s: string) => s[0].toUpperCase() + s.slice(1);
const dayText = (day: string, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) =>
  new Date(day + "T12:00:00Z").toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
const plural = (n: number, one: string, many = one + "s") => n.toLocaleString("en-US") + " " + (n === 1 ? one : many);
const hourText = (hour: number) => (hour % 12 || 12) + (hour < 12 ? " AM" : " PM");

export default function Admin(props: { login: () => void; signedIn: boolean }) {
  return <QueryClientProvider client={queries}><Console {...props} /></QueryClientProvider>;
}

function Console({ login, signedIn }: { login: () => void; signedIn: boolean }) {
  const [params, setParams] = useSearchParams();
  const days = periods.find(p => String(p) === params.get("days")) ?? 30;
  const game = games.find(g => g.id === params.get("game"))?.id ?? "all";
  const { data, error, isFetching, refetch, dataUpdatedAt } = useQuery({
    queryKey: ["plays", days, game, signedIn], queryFn: () => loadReport(days, game), enabled: signedIn,
    placeholderData: keepPreviousData, refetchInterval: 60_000, retry: (n, e) => !(e instanceof NotAdmin) && n < 2,
  });
  function choose(key: string, value: string) {
    setParams(old => { const next = new URLSearchParams(old); next.set(key, value); return next; }, { replace: true });
  }

  if (!signedIn) return <Notice title="Admin console" text="Sign in with your admin account to see how people are playing.">
    <button className="primary" onClick={login}><LogIn /> Sign in</button>
  </Notice>;
  if (error instanceof NotAdmin) return <Notice title="No access" text="This account isn’t an admin. Sign out, then sign in with the admin account.">
    <button className="primary" onClick={login}>Open your account</button>
  </Notice>;
  if (!data) return error ? <Notice title="Couldn’t load the numbers" text="Check your connection and try again.">
    <button className="primary" onClick={() => refetch()}><RefreshCw /> Try again</button>
  </Notice> : <div className="loading" role="status">Adding up the plays…</div>;

  return <main className="con">
    <header className="con-head">
      <div>
        <h1>How people play</h1>
        <p>{dayText(data.from)} to {dayText(data.today)} · Updated {new Date(dataUpdatedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</p>
      </div>
      <div className="con-filters">
        <Choice label="Game" value={game} options={games} pick={v => choose("game", v)} />
        <Choice label="Period" value={String(days)} options={periods.map(p => ({ id: String(p), label: p + " days" }))} pick={v => choose("days", v)} />
        <button className="tool" aria-label="Refresh" disabled={isFetching} onClick={() => refetch()}>
          <RefreshCw className={isFetching ? "con-spin" : ""} />
        </button>
      </div>
    </header>
    {error && <p className="con-note" role="alert">The latest refresh failed. These numbers may be out of date.</p>}
    {!data.since && <p className="con-note" role="status">
      <b>Waiting for the first play.</b> Detailed numbers fill in from the moment someone opens a board on the live site. Earlier records are at the bottom of this page.
    </p>}
    <Figures report={data} />
    <Timeline key={game + days} report={data} game={game} />
    <section className="con-games" aria-label="Results by game">
      {game !== "grid" && <ChainBox report={data} />}
      {game !== "chain" && <GridBox report={data} />}
    </section>
    <div className="con-pair">
      <Falloff report={data} />
      <Returning report={data} game={game} />
    </div>
    <Hours report={data} />
    <Puzzles report={data} />
    <div className="con-trio">
      <Panel title="Ways they play">
        <Bars items={data.modes.map(m => ({ label: modeName[m.mode] ?? m.mode, n: m.attempts }))} />
      </Panel>
      <Panel title="Devices">
        <Bars items={data.devices.map(d => ({ label: d.device === "desktop" ? "Computer" : title(d.device), n: d.attempts }))} />
      </Panel>
      <Panel title="Where visitors come from" note={plural(data.visits, "visit") + " · " + plural(data.shares, "share")}>
        <Bars items={data.sources.slice(0, 6).map(s => ({ label: sourceName[s.source] ?? title(s.source), n: s.visits }))} empty="No visits in this period." />
      </Panel>
    </div>
    <Recent report={data} />
    <Earlier report={data} />
    <Method since={data.since} />
  </main>;
}

function Notice({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return <main className="con con-gate"><h1>{title}</h1><p>{text}</p>{children}</main>;
}

function Choice<T extends string = string>({ label, value, options, pick }: {
  label: string; value: T; options: { id: T; label: string }[]; pick: (value: T) => void;
}) {
  return <div className="tabs con-choice" role="group" aria-label={label}>
    {options.map(o => <button key={o.id} aria-pressed={o.id === value} onClick={() => pick(o.id)}>{o.label}</button>)}
  </div>;
}

function Panel({ title, note, children, className = "" }: { title: string; note?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={"con-panel " + className}>
    <div className="con-title"><h2>{title}</h2>{note && <p>{note}</p>}</div>
    {children}
  </section>;
}

const Empty = ({ children = "No plays in this period yet." }: { children?: ReactNode }) => <p className="con-empty">{children}</p>;

function Trend({ now, before }: { now: number; before?: number }) {
  const diff = change(now, before);
  if (!diff) return null;
  const Icon = diff.flat ? Minus : diff.up ? ArrowUpRight : ArrowDownRight;
  return <span className="con-trend"><Icon />{diff.text}<span className="con-hidden"> compared with the period before</span></span>;
}

function Figures({ report: { current: c, previous: p } }: { report: Report }) {
  return <section className="con-figures" aria-label="Totals">
    <div>
      <h2>Players</h2><b>{c.players.toLocaleString("en-US")}</b><Trend now={c.players} before={p?.players} />
      <p>{c.newPlayers.toLocaleString("en-US")} new, {(c.players - c.newPlayers).toLocaleString("en-US")} returning</p>
    </div>
    <div>
      <h2>Attempts</h2><b>{c.attempts.toLocaleString("en-US")}</b><Trend now={c.attempts} before={p?.attempts} />
      <p>{each(c.attempts, c.players)} per player</p>
    </div>
    <div>
      <h2>Finished</h2><b>{percent(c.finished, c.attempts)}</b>
      <p>{c.finished.toLocaleString("en-US")} of {plural(c.attempts, "attempt")}</p>
    </div>
    <div>
      <h2>Typical time</h2><b>{duration(c.seconds)}</b>
      <p>First tap to last move, finished games</p>
    </div>
  </section>;
}

function Timeline({ report, game }: { report: Report; game: GameFilter }) {
  const { days } = report;
  const [picked, setPicked] = useState<number | null>(null);
  const top = Math.max(4, ...days.map(d => d.chain + d.grid));
  const shown = days[picked ?? days.length - 1];
  const every = Math.ceil(days.length / 6);
  return <Panel title="Plays per day" className="con-timeline" note={<span aria-live="polite">
    <b>{dayText(shown.day, { weekday: "short", month: "short", day: "numeric" })}</b>
    {game !== "grid" && <span className="con-key chain">{shown.chain} Chain</span>}
    {game !== "chain" && <span className="con-key grid">{shown.grid} Grid</span>}
    <span>{plural(shown.players, "player")}</span>
  </span>}>
    <div className="con-chart" onMouseLeave={() => setPicked(null)}>
      <span className="con-top" aria-hidden="true">{top}</span>
      <div className="con-columns">
        {days.map((d, i) => <button key={d.day} aria-pressed={picked === i} onClick={() => setPicked(i)}
          onMouseEnter={() => setPicked(i)} onFocus={() => setPicked(i)}
          aria-label={dayText(d.day) + ": " + d.chain + " Chain, " + d.grid + " Grid, " + plural(d.players, "player")}>
          {!!d.grid && <i className="grid" style={{ height: (100 * d.grid) / top + "%" }} />}
          {!!d.chain && <i className="chain" style={{ height: (100 * d.chain) / top + "%" }} />}
        </button>)}
      </div>
      <div className="con-axis" aria-hidden="true">
        {days.filter((_, i) => (days.length - 1 - i) % every === 0).map(d => <span key={d.day}>{dayText(d.day)}</span>)}
      </div>
    </div>
  </Panel>;
}

function Bars({ items, empty, accent = "" }: { items: Bucket[]; empty?: string; accent?: string }) {
  const total = items.reduce((sum, item) => sum + item.n, 0);
  const most = Math.max(1, ...items.map(item => item.n));
  if (!total) return <Empty>{empty}</Empty>;
  return <ul className={"con-bars " + accent}>
    {items.map(({ label, n }) => <li key={label}>
      <span>{label}</span><i><i style={{ width: (100 * n) / most + "%" }} /></i><b>{n.toLocaleString("en-US")}</b><small>{percent(n, total)}</small>
    </li>)}
  </ul>;
}

function ChainBox({ report }: { report: Report }) {
  const [length, setLength] = useState<"4" | "5">("4");
  const { "4": four, "5": five } = report.boards;
  const rows: [string, (s: typeof four) => string][] = [
    ["Players", s => s.players.toLocaleString("en-US")],
    ["Attempts", s => s.attempts.toLocaleString("en-US")],
    ["Solved", s => percent(s.won, s.attempts)],
    ["Average moves to solve", s => s.moves === null ? "–" : String(s.moves)],
    ["Found the best route", s => percent(s.bestRoute, s.won)],
    ["Used a nudge", s => percent(s.hinted, s.attempts)],
    ["Played Hard mode", s => percent(s.hard, s.attempts)],
    ["Rejected words per attempt", s => each(s.rejected, s.attempts)],
    ["Typical time", s => duration(s.seconds)],
  ];
  return <article className="con-box chain">
    <h2><span className="game-stamp"><Link2 /></span> Morph Chain</h2>
    <div className="con-sheet">
      <table>
        <thead><tr><th scope="col"><span className="con-hidden">Measure</span></th><th scope="col">4 letters</th><th scope="col">5 letters</th></tr></thead>
        <tbody>{rows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value(four)}</td><td>{value(five)}</td></tr>)}</tbody>
      </table>
      <div className="con-subtitle">
        <h3>How attempts end</h3>
        <Choice label="Chain length" value={length} options={lengths} pick={v => setLength(v)} />
      </div>
      <Bars items={chainOutcomes(report, length)} accent="chain" />
    </div>
  </article>;
}

function GridBox({ report }: { report: Report }) {
  const g = report.boards.grid;
  const rows: [string, string][] = [
    ["Players", g.players.toLocaleString("en-US")],
    ["Attempts", g.attempts.toLocaleString("en-US")],
    ["Finished all 15 moves", percent(g.finished, g.attempts)],
    ["Average score", g.score === null ? "–" : String(g.score)],
    ["Used a hint", percent(g.hinted, g.attempts)],
    ["Rejected words per attempt", each(g.rejected, g.attempts)],
    ["Rejected as not in dictionary", percent(g.unknownWords, g.rejected)],
    ["Signed in while playing", percent(g.signedIn, g.attempts)],
    ["Typical time", duration(g.seconds)],
  ];
  return <article className="con-box grid">
    <h2><span className="game-stamp"><Grid2X2 /></span> Morph Grid</h2>
    <div className="con-sheet">
      <table>
        <thead><tr><th scope="col"><span className="con-hidden">Measure</span></th><th scope="col">5×5 board</th></tr></thead>
        <tbody>{rows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody>
      </table>
      <div className="con-subtitle"><h3>Medals earned</h3></div>
      <Bars items={gridOutcomes(report)} accent="grid" />
    </div>
  </article>;
}

function Falloff({ report: { current: c, stops } }: { report: Report }) {
  const steps = [
    { label: "Opened a board", n: c.opened }, { label: "Made a move", n: c.openedPlayed }, { label: "Finished", n: c.openedFinished },
  ];
  const left = stops.reduce((sum, s) => sum + s.n, 0);
  const longest = Math.max(15, ...stops.map(s => s.moves));
  const at = (moves: number, game: string) => stops.find(s => s.moves === moves && s.game === game)?.n ?? 0;
  const columns = Array.from({ length: longest }, (_, i) => ({ moves: i + 1, chain: at(i + 1, "chain"), grid: at(i + 1, "grid") }));
  const top = Math.max(1, ...columns.map(s => s.chain + s.grid));
  return <Panel title="Where plays drop off">
    {!c.opened ? <Empty>No boards opened in this period yet.</Empty> : <ol className="con-funnel">
      {steps.map(s => <li key={s.label}>
        <i style={{ width: Math.max(2, (100 * s.n) / c.opened) + "%" }} />
        <span>{s.label}</span><b>{s.n.toLocaleString("en-US")}</b><small>{percent(s.n, c.opened)}</small>
      </li>)}
    </ol>}
    <h3>Last move before leaving</h3>
    {!left ? <Empty>No unfinished plays in this period.</Empty> : <div className="con-stops" role="img"
      aria-label={"Unfinished plays by last move: " + columns.filter(s => s.chain + s.grid).map(s => "move " + s.moves + ", " + (s.chain + s.grid)).join("; ")}>
      {columns.map(s => <div key={s.moves}>
        <span>{!!s.grid && <i className="grid" style={{ height: (100 * s.grid) / top + "%" }} />}{!!s.chain && <i className="chain" style={{ height: (100 * s.chain) / top + "%" }} />}</span>
        <small>{s.moves}</small>
      </div>)}
    </div>}
  </Panel>;
}

function Returning({ report: { returning: r, current: c }, game }: { report: Report; game: GameFilter }) {
  const back = c.players - c.newPlayers;
  return <Panel title="Coming back" note={game === "all" ? undefined : "Return rates cover both games"}>
    {!c.players ? <Empty /> : <div className="con-split" role="img" aria-label={plural(c.newPlayers, "new player") + ", " + plural(back, "returning player")}>
      {!!c.newPlayers && <span style={{ flexGrow: c.newPlayers }}>{c.newPlayers} new</span>}
      {!!back && <span style={{ flexGrow: back }}>{back} returning</span>}
    </div>}
    <dl className="con-returns">
      <div><dt>Played again the next day</dt><dd>{percent(r.next, r.nextOf)}</dd>
        <p>{r.nextOf ? r.next + " of " + plural(r.nextOf, "first-time player") : "Needs a day of first-time players"}</p></div>
      <div><dt>Played again within a week</dt><dd>{percent(r.week, r.weekOf)}</dd>
        <p>{r.weekOf ? r.week + " of " + plural(r.weekOf, "first-time player") : "Needs a week of first-time players"}</p></div>
    </dl>
    <h3>Habits</h3>
    {!c.attempts ? <Empty /> : <ul className="con-bars con-habits">
      {([["Used a hint", c.hinted], ["Used undo", c.undone], ["Were signed in", c.signedIn]] as const).map(([label, n]) => <li key={label}>
        <span>{label}</span><i><i style={{ width: (100 * n) / c.attempts + "%" }} /></i><b>{percent(n, c.attempts)}</b><small>of attempts</small>
      </li>)}
    </ul>}
  </Panel>;
}

function Hours({ report: { hours } }: { report: Report }) {
  const most = Math.max(0, ...hours.map(h => h.n));
  const busiest = hours.find(h => h.n === most && most > 0);
  return <Panel title="When they play" note={busiest ? "Busiest: " + weekdays[busiest.dow - 1] + " at " + hourText(busiest.hour) + " Eastern" : "Eastern time"}>
    {!most ? <Empty /> : <div className="con-heat">
      {weekdays.map((name, i) => <div key={name} className="con-heat-row">
        <span>{name}</span>
        {Array.from({ length: 24 }, (_, hour) => {
          const n = hours.find(h => h.dow === i + 1 && h.hour === hour)?.n ?? 0;
          return <i key={hour} title={name + " " + hourText(hour) + " · " + plural(n, "play")}
            style={n ? { background: `color-mix(in srgb, var(--con-heat) ${25 + Math.round((75 * n) / most)}%, var(--surface))` } : undefined} />;
        })}
      </div>)}
      <div className="con-heat-row con-heat-axis" aria-hidden="true"><span />{[0, 6, 12, 18].map(h => <small key={h}>{hourText(h)}</small>)}</div>
    </div>}
  </Panel>;
}

function Puzzles({ report: { puzzles } }: { report: Report }) {
  const [all, setAll] = useState(false);
  const shown = all ? puzzles : puzzles.slice(0, 9);
  return <Panel title="Daily puzzles" note="A low solve rate or long time marks a hard one">
    {!puzzles.length ? <Empty>No daily puzzles played in this period yet.</Empty> : <>
      <div className="con-scroll" tabIndex={0} role="region" aria-label="Daily puzzles">
        <table className="con-table">
          <thead><tr><th>Puzzle</th><th>Game</th><th>Attempts</th><th>Finished</th><th>Solved</th><th>Average result</th><th>Used help</th><th>Typical time</th></tr></thead>
          <tbody>{shown.map(p => <tr key={p.day + p.board}>
            <th scope="row">#{edition(p.day)} <small>{dayText(p.day)}</small></th>
            <td><span className={"con-key " + (p.board === "grid" ? "grid" : "chain")}>{boardName[p.board]}</span></td>
            <td>{p.attempts}</td><td>{percent(p.finished, p.attempts)}</td>
            <td>{p.board === "grid" ? "–" : percent(p.won, p.attempts)}</td>
            <td>{p.board === "grid" ? (p.score === null ? "–" : p.score + " points") : p.moves === null ? "–" : <>{p.moves} moves <small>best {p.best}</small></>}</td>
            <td>{percent(p.hinted, p.attempts)}</td><td>{duration(p.seconds)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {puzzles.length > 9 && <button className="subtle con-more" onClick={() => setAll(!all)}>{all ? "Show fewer" : "Show all " + puzzles.length}</button>}
    </>}
  </Panel>;
}

function outcome(r: Report["recent"][number]) {
  if (!r.finished) return "Move " + r.moves + (r.board === "grid" ? " of 15" : "") + ", not finished";
  if (r.board === "grid") return r.score === null ? "Finished" : r.score + " points";
  return r.won ? "Solved in " + r.moves + (r.best !== null && r.moves <= r.best ? ", best route" : "") : "Out of moves";
}

function Recent({ report: { recent } }: { report: Report }) {
  return <Panel title="Latest plays">
    {!recent.length ? <Empty /> : <div className="con-scroll" tabIndex={0} role="region" aria-label="Latest plays">
      <table className="con-table">
        <thead><tr><th>Started</th><th>Game</th><th>Mode</th><th>Result</th><th>Help used</th><th>Rejected words</th><th>Time</th><th>Player</th></tr></thead>
        <tbody>{recent.map(r => <tr key={r.at}>
          <th scope="row">{new Date(r.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</th>
          <td><span className={"con-key " + (r.board === "grid" ? "grid" : "chain")}>{boardName[r.board]}</span></td>
          <td>{modeName[r.mode]}{r.hard ? ", Hard" : ""}</td><td>{outcome(r)}</td><td>{r.hints || "–"}</td><td>{r.rejected || "–"}</td>
          <td>{duration(r.seconds)}</td><td>{r.fresh ? "New" : "Returning"}, {r.device === "desktop" ? "computer" : r.device}</td>
        </tr>)}</tbody>
      </table>
    </div>}
  </Panel>;
}

function Earlier({ report: { history } }: { report: Report }) {
  if (!history.length) return null;
  return <details className="con-panel con-earlier">
    <summary><h2>Earlier records</h2><p>Before detailed tracking. Mostly signed-in players, so real totals were higher.</p></summary>
    <div className="con-scroll" tabIndex={0} role="region" aria-label="Earlier records">
      <table className="con-table">
        <thead><tr><th>Month</th><th>Game</th><th>Games</th><th>Finished</th><th>Signed-in players</th></tr></thead>
        <tbody>{history.map((h, i) => <tr key={i}>
          <th scope="row">{dayText(h.month, { month: "long", year: "numeric" })}</th>
          <td><span className={"con-key " + h.game}>{title(h.game)}</span></td>
          <td>{h.games ?? 0}</td><td>{h.finished}</td><td>{h.players ?? "Not recorded"}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </details>;
}

function Method({ since }: { since: string | null }) {
  const [skip, setSkip] = useState(skipsCounts);
  return <footer className="con-method">
    <label><input type="checkbox" checked={skip} onChange={e => { setSkipsCounts(e.target.checked); setSkip(e.target.checked); }} />
      Leave out my own plays in this browser</label>
    <p>A player is one browser, so someone on a phone and a laptop counts twice. An attempt starts with the first move. People who turn on Do Not Track aren’t counted.
      {since ? " Tracking began " + dayText(since, { month: "long", day: "numeric", year: "numeric" }) + "." : ""} Today is {dayText(getEasternDateString())} in Eastern time.</p>
  </footer>;
}
