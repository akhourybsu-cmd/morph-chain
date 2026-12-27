import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, BellPlus, CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Lesson } from "@/components/play/Lesson";
import { download } from "@/lib/download";
import { Duo, Milestone } from "@/components/play/Sharing";
import { edition, datedPath, publicSite, launch, dayLabel, type Board } from "@/lib/links";
import { validDay } from "@/lib/awardStore";
import { getYesterday } from "@/lib/dateUtils";
import { recentResults, lastWeek, summaryOf, syncedResults, type Summary } from "@/lib/engagement";
import { loadGridGameState } from "@/lib/gridStorage";
import { loadGameState } from "@/lib/storage";
import { client, currentAccount } from "@/lib/player/account";
import { pages } from "@/lib/searchPages";

const boardNames: Record<Board, string> = { "4": "Daily Chain", "5": "Five-letter bonus", grid: "Morph Grid" };

function Archive({ today }: { today: string }) {
  const requested = new URLSearchParams(useLocation().search).get("day");
  const [day, setDay] = useState(validDay(requested) && requested >= launch && requested < today
    ? requested : getYesterday(today));
  const valid = validDay(day) && day >= launch && day < today;
  const move = (diff: number) => setDay(new Date(Date.parse(day) + diff * 86400000).toISOString().slice(0, 10));
  return (
    <>
      <p>Pick any past day. Play for fun without changing today’s scores, streaks or achievements.</p>
      <section className="date-box">
        <div className="date-switch">
          <button
            className="tool"
            disabled={!valid || day === launch}
            onClick={() => move(-1)}
            aria-label="Previous day"
          >
            <ChevronLeft />
          </button>
          <input
            type="date"
            aria-label="Archive date"
            value={day}
            min={launch}
            max={getYesterday(today)}
            onChange={(e) => setDay(e.target.value)}
          />
          <button
            className="tool"
            disabled={!valid || day >= getYesterday(today)}
            onClick={() => move(1)}
            aria-label="Next day"
          >
            <ChevronRight />
          </button>
        </div>
        {valid ? (
          <>
            <h2>
              {dayLabel(day)} · #{edition(day)}
            </h2>
            {(["4", "5", "grid"] as const).map((b) => (
              <Link className={"choice " + (b === "grid" ? "grid" : "chain")} key={b} to={datedPath(b, day)}>
                <span>{boardNames[b]}</span>
                <ArrowRight />
              </Link>
            ))}
          </>
        ) : (
          <p role="status">Choose a date between {dayLabel(launch)} and yesterday.</p>
        )}
      </section>
      <p>
        Each board remembers the last archive date you played in this browser. Earlier Grids use today’s color
        rules.
      </p>
    </>
  );
}

function Rules() {
  return (
    <>
      <p>
        Play free without an account. Everyone gets the same new boards at midnight
        Eastern.
      </p>
      <section className="guide-box chain">
        <h2>How to play a word ladder</h2>
        <p>
          A word ladder connects a start word to a goal through a series of real words. In Morph Chain, change
          one letter at a time, keep the same length and use each word just once. Every new word must be in the
          game’s dictionary. Try turning COLD into WARM in this practice example, not today’s puzzle.
        </p>
        <Lesson game="chain" />
        <p>
          <strong>COLD → CORD → CARD → WARD → WARM.</strong> Four changes connect the five words. A Diamond
          means you took a shortest route for your mode.
        </p>
        <ol className="ladder-steps">
          <li><strong>COLD → CORD:</strong> replace the third letter, L, with R.</li>
          <li><strong>CORD → CARD:</strong> replace the second letter, O, with A.</li>
          <li><strong>CARD → WARD:</strong> replace the first letter, C, with W.</li>
          <li><strong>WARD → WARM:</strong> replace the fourth letter, D, with M to reach the goal.</li>
        </ol>
        <h3>Picture clues for early readers</h3>
        <p>
          In <Link className="guide-link" reloadDocument to="/kids">Morph Chain Kids</Link>, solve a riddle
          by swapping the marked letter. Pick from three letters to make the word in the picture.
          Choose Today and solve the daily puzzle to earn one of 60 stickers. Free play and replays don’t add stickers. Hints and extra tries are free.
        </p>
        <h3>Four letters, five letters and Hard mode</h3>
        <p>
          The daily board uses four-letter words. The five-letter bonus gives you one Double Swap after three
          single changes: replace two letters in one move, ending on a valid word. You can save it for later.
          Both boards have a move limit shown above the word tiles.
        </p>
        <p>
          Choose Hard mode before your first move or nudge. Each move must reduce the shortest single-letter
          route to the goal—not just increase the number of green letters. In normal mode, you can take a detour;
          even a green letter can be changed.
        </p>
        <h3>When you get stuck</h3>
        <p>
          Tap a tile to replace its letter or type the whole word. Cancel clears your edit. Until the round ends,
          Undo takes back one submitted word and restores that move. A nudge highlights a position. Reveal shows
          the word for that same nudge. Each daily board has three nudges. Return to the same chain to see a
          clue again without using another nudge.
        </p>
        <p>
          Want another try? Practice stays separate from daily results. The <Link className="guide-link" to="/archive">puzzle archive</Link> lets
          you revisit earlier days, and the <Link className="guide-link" to="/strategy">strategy guide</Link> shows how to work backward from the goal.
        </p>
        <Link to="/chain" className="primary">
          Play Morph Chain <ArrowRight />
        </Link>
      </section>
      <section className="guide-box grid">
        <h2>How to play Morph Grid</h2>
        <p>
          Find a word with at least four letters. Drag or tap neighboring tiles, including diagonals. Use a tile
          once per word and each word once per game. The letters change after every accepted word.
        </p>
        <Lesson game="grid" />
        <p>
          Each color step scores one point. A lightning tile steps twice. Advance all 25 tiles to the next level
          to earn 10 extra points. Finish your 15 moves to bank your score.
        </p>
        <p>Bronze starts at 60 points, Silver at 90, Gold at 110 and Platinum at 135.</p>
        <Link to="/grid" className="primary">
          Play Morph Grid <ArrowRight />
        </Link>
      </section>
    </>
  );
}
function Strategy() {
  return (
    <>
      <h2>Start one step from the goal</h2>
      <p>
        Suppose you need to turn COLD into WARM. List words that could sit just before WARM. WARD works, as do
        HARM and WORM. Now look for something reachable from COLD that connects to one of them.
      </p>
      <p>
        CORD is one move away. From there, CARD puts WARD within reach. Reading that route forward gives COLD →
        CORD → CARD → WARD → WARM.
      </p>
      <h2>When a matching letter gets in the way</h2>
      <p>
        Green means the letter is in the right place. You can still change it. If every useful move looks blocked,
        try moving a matched vowel and check the remaining step count. Undo a detour before spending a nudge.
      </p>
      <h2>Save your Double Swap for a bottleneck</h2>
      <p>
        On the five-letter board, look for a valid word two positions from your goal. After three single swaps you
        can jump the gap even if the intermediate word would be invalid.
      </p>
      <Link className="primary" to="/chain?length=5">
        Try the five-letter bonus <ArrowRight />
      </Link>
      <h2>How four letters can outscore seven</h2>
      <p>
        Imagine 24 tiles have reached level one. A four-letter word across the last blank tile scores four steps
        plus ten for the layer. A seven-letter word earns three extra steps, so check where those steps will land.
        The point preview includes layer and lightning bonuses.
      </p>
      <p>
        Try tracing the same word along a different path before submitting. A lightning tile adds a step and
        reshuffles its row. At the end of a game, compare the preview with the points you need for your next
        medal.
      </p>
      <Link className="primary" to="/grid">
        Try a 15-move Grid <ArrowRight />
      </Link>
    </>
  );
}
function Week({ day }: { day: string }) {
  const days = lastWeek(day);
  const id = currentAccount().user?.id;
  const [remote, setRemote] = useState<Summary[]>([]);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!client || !id) return;
    let live = true;
    setNote("Checking synced results…");
    void client
      .from("morph_player_progress")
      .select("slot,data")
      .eq("user_id", id)
      .in("slot", ["initial", ...lastWeek(day).flatMap((d) => ["4", "5", "grid"].map((b) => d + ":" + b))])
      .then(({ data, error }) => {
        if (!live) return;
        setNote(error ? "Showing results saved on this device." : "");
        if (data) setRemote(syncedResults(data));
      });
    return () => {
      live = false;
    };
  }, [day, id]);
  const byDay = new Map<string, Summary>();
  const saved = [loadGameState(4), loadGameState(5), ...days.map(loadGridGameState)]
    .filter(Boolean)
    .map(summaryOf);
  [...recentResults(day), ...saved, ...remote].forEach((s) => {
    if (s && days.includes(s.day)) byDay.set(s.day + s.board, s);
  });
  const items = Array.from(byDay.values());
  const wins = items.filter((s) => s.board !== "grid" && s.won).length;
  const grids = items.filter((s) => s.board === "grid");
  const title =
    wins +
    " Chain " +
    (wins === 1 ? "win" : "wins") +
    " · " +
    grids.length +
    " Grid " +
    (grids.length === 1 ? "finish" : "finishes");
  const detail = grids.length
    ? "Best Grid · " + Math.max(...grids.map((s) => s.score)) + " points"
    : "Last 7 days · " + dayLabel(day);
  return (
    <>
      <p>Your last seven days of saved daily results. Practice and archive games stay separate.</p>
      <section className="week-board">
        <h2>{title}</h2>
        <p>{detail}</p>
        <div className="week-line">
          <b>Day</b>
          <b>4 letters</b>
          <b>5 letters</b>
          <b>Grid</b>
        </div>
        {days.map((d) => (
          <div className="week-line" key={d}>
            <b>{d === day ? "Today" : dayLabel(d).split(",")[0]}</b>
            {(["4", "5", "grid"] as Board[]).map((b) => {
              const s = byDay.get(d + b);
              return (
                <span key={b}>
                  {!s ? "—" : b === "grid" ? s.score + " pts" : s.won ? s.score + " moves" : "Out"}
                </span>
              );
            })}
          </div>
        ))}
        {!!items.length && (
          <Milestone name="My week" label="Share weekly recap" kind="weekly" headline={title} detail={detail} />
        )}
        {note && <small role="status">{note}</small>}
      </section>
      <Duo day={day} />
      <Link to="/" className="primary">
        Today’s games <ArrowRight />
      </Link>
    </>
  );
}

export function Reminder() {
  const { hash, key } = useLocation();
  const controls = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (hash !== "#reminder" || !controls.current) return;
    controls.current.open = true;
    controls.current.scrollIntoView({ block: "center" });
    controls.current.querySelector("summary")?.focus({ preventScroll: true });
  }, [hash, key]);
  const [time, setTime] = useState("08:00");
  function save() {
    const date = new Date();
    const start = new Date(date);
    const [hour, minute] = time.split(":").map(Number);
    start.setHours(hour, minute, 0, 0);
    if (+start <= +date) start.setDate(start.getDate() + 1);
    const localDate = [
      start.getFullYear(),
      String(start.getMonth() + 1).padStart(2, "0"),
      String(start.getDate()).padStart(2, "0"),
    ].join("");
    const stamp = date
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d+Z/, "Z");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Morph Games//Daily puzzles//EN",
      "BEGIN:VEVENT",
      "UID:daily-games@morphchaingame.com",
      "DTSTAMP:" + stamp,
      "DTSTART:" + localDate + "T" + time.replace(":", "") + "00",
      "DURATION:PT5M",
      "RRULE:FREQ=DAILY",
      "SUMMARY:Morph Games · Daily word puzzles",
      "TRANSP:TRANSPARENT",
      "DESCRIPTION:Play " + publicSite + "/?src=calendar",
      "URL:" + publicSite + "/?src=calendar",
      "BEGIN:VALARM",
      "TRIGGER:PT0S",
      "ACTION:DISPLAY",
      "DESCRIPTION:Time for Morph Games",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ];
    download(new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" }), "Morph-Games.ics");
  }
  return (
    <details className="milestone" id="reminder" ref={controls}>
      <summary>
        <BellPlus />
        Daily reminder
      </summary>
      <p>
        Choose a local time, then open the downloaded event in your calendar. Remove the recurring event there to
        stop reminders.
      </p>
      <div className="share-actions">
        <input type="time" aria-label="Reminder time" value={time} onChange={(e) => setTime(e.target.value)} />
        <button className="subtle" disabled={!time} onClick={save}>
          <CalendarDays />
          Add to calendar
        </button>
      </div>
    </details>
  );
}
export default function Discover({ day }: { day: string }) {
  const page = useLocation().pathname.replace(/\/$/, "");
  return (
    <main className="help-page discover chain">
      <h1>{pages[page]?.heading}</h1>
      {page === "/archive" ? (
        <Archive today={day} />
      ) : page === "/strategy" ? (
        <Strategy />
      ) : page === "/week" ? (
        <Week day={day} />
      ) : (
        <Rules />
      )}
      <Reminder />
      <nav className="discovery-links" aria-label="Explore">
        <Link to="/">Games</Link>
        <Link to="/how-to-play">How to play</Link>
        <Link to="/strategy">Strategy</Link>
        <Link to="/archive">Archive</Link>
        <Link to="/share">Share</Link>
        <Link to="/support">Help</Link>
      </nav>
    </main>
  );
}
