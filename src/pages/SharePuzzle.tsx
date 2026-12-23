import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CardTools, CopyAction } from "@/components/play/Sharing";
import { datedPath, dayLabel, edition, publicSite, type Board } from "@/lib/links";
import { puzzleForDay } from "@/lib/gameLogic";
import { diamondTarget } from "@/lib/chain/route";
import { loadDictionary } from "@/lib/grid/dictionary";
import { openGrid } from "@/lib/grid/round";
import type { Art } from "@/lib/shareArt";

const channels = ["Friends", "Instagram", "TikTok", "YouTube", "Facebook", "Reddit", "Threads", "X", "Pinterest"];
export default function SharePuzzle({ day }: { day: string }) {
  const [board, setBoard] = useState<Board>("4");
  const [channel, setChannel] = useState(channels[0]);
  const [grid, setGrid] = useState<string[][]>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (board !== "grid") return;
    let current = true;
    loadDictionary()
      .then(() => {
        if (current) setGrid(openGrid(day).grid.map((row) => row.map((t) => t.char)));
      })
      .catch(() => fail(true));
    return () => {
      current = false;
    };
  }, [day, board]);
  const num = edition(day);
  const card = useMemo<Art>(() => {
    const kicker = "DAILY CHALLENGE  ·  #" + num;
    if (board === "grid")
      return {
        name: "Morph Grid",
        kicker,
        headline: "Find a 5-letter word",
        detail: "Connect neighbors, even diagonally.",
        rows: grid,
        palette: grid?.map((row) => row.map(() => "#e4dbff")),
      };
    const p = puzzleForDay(board === "4" ? 4 : 5, day);
    const moves = diamondTarget(p, false);
    const blanks = Array.from({ length: moves - 1 }, () => Array(p.wordLength).fill("?"));
    return {
      name: "Morph Chain",
      kicker,
      headline: "Can you do it in " + moves + " moves?",
      detail: board === "4" ? "Change one letter per move." : "Earn a Double Swap after 3 moves.",
      rows: [p.startWord.split(""), ...blanks, p.goalWord.split("")],
      palette: [
        Array(p.wordLength).fill("#83e4bb"),
        ...blanks.map((row) => row.map(() => "#fffdf5")),
        Array(p.wordLength).fill("#c3acff"),
      ],
    };
  }, [num, day, board, grid]);
  const play = datedPath(board, day);
  const url = publicSite + play + "&src=" + channel.toLowerCase();
  const topic =
    board === "grid"
      ? "Trace a five-letter word on this board. Can you reach 135 points in 15 moves?"
      : card.rows[0].join("") +
        " → " +
        card.rows[card.rows.length - 1].join("") +
        "\n" +
        card.headline +
        " " +
        card.detail;
  const question = board === "grid" ? "Which tile would you start on?" : "Which letter would you change first?";
  const text =
    channel === "Reddit"
      ? "Here’s " +
        card.name +
        ", a free daily puzzle. " +
        topic +
        "\n" +
        question +
        " Spoiler tags for solutions, please.\n" +
        url
      : [
          topic,
          card.name + " #" + num + " · " + dayLabel(day),
          question,
          url,
          ["Instagram", "YouTube", "TikTok", "Pinterest"].includes(channel)
            ? "#DailyPuzzle #WordGames #MorphGames"
            : "",
        ]
          .filter(Boolean)
          .join("\n");
  return (
    <main className={"help-page discover share-page " + (board === "grid" ? "grid" : "chain")}>
      <h1>Challenge a friend</h1>
      <p>Pick today’s puzzle. Your link will still open this board tomorrow in the archive.</p>
      <div className="tabs full">
        {(["4", "5", "grid"] as const).map((b) => (
          <button key={b} aria-pressed={board === b} onClick={() => setBoard(b)}>
            {b === "grid" ? "Grid" : b + " letters"}
          </button>
        ))}
      </div>
      <div className="share-studio">
        {board === "grid" && !grid ? (
          <p role="status">{failed ? "Grid couldn’t load. Refresh to retry." : "Laying out the board…"}</p>
        ) : (
          <CardTools card={card} video board={board} />
        )}
        <section>
          <label>
            Caption for{" "}
            <select value={channel} onChange={(e) => setChannel(e.target.value)}>
              {channels.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <p className="caption">{text}</p>
          <div className="share-actions">
            <CopyAction text={text} native label="Share" board={board} />
            <CopyAction text={text} label="Copy caption" board={board} />
            <CopyAction text={url} label="Copy link" board={board} />
          </div>
          <Link className="primary" to={play}>
            Play this puzzle
          </Link>
          <small>
            Save the image or clip and add the caption in your app. The Grid challenge uses the starting letters.
            Post your own score from the results screen.
          </small>
        </section>
      </div>
    </main>
  );
}
