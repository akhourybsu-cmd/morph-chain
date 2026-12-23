import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { Copy, Download, Share2, Users, Check, Video } from "lucide-react";
import { download } from "@/lib/download";
import { drawCard, type Art } from "@/lib/shareArt";
import { client, currentAccount, subscribeAccount } from "@/lib/player/account";
import { count } from "@/lib/engagement";
import { compareScore, datedPath, edition, publicSite, type Board } from "@/lib/links";
import { loadGameState } from "@/lib/storage";
import { loadGridGameState } from "@/lib/gridStorage";
import { shades } from "@/lib/grid/colors";

export function CopyAction({
  text,
  label = "Copy",
  native = false,
  board = "site",
}: {
  text: string;
  label?: string;
  native?: boolean;
  board?: Board | "site";
}) {
  const [status, set] = useState<"ready" | "copied" | "manual">("ready");
  useEffect(() => set("ready"), [text]);
  async function run() {
    try {
      if (native && navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        set("copied");
      }
      count("share", board);
    } catch (err) {
      if ((err as Error).name !== "AbortError") set("manual");
    }
  }
  return (
    <>
      <button className="subtle" onClick={run}>
        {status === "copied" ? (
          <>
            <Check /> Copied
          </>
        ) : (
          <>
            {native ? <Share2 /> : <Copy />}
            {label}
          </>
        )}
      </button>
      {status === "manual" && (
        <textarea
          className="copy-box"
          aria-label="Copy manually"
          value={text}
          readOnly
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
}

function recordStory(card: Art, onReady: (file: Blob | null) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d")!;
  const format = ["video/mp4", "video/webm;codecs=vp8", "video/webm"].find((t) =>
    MediaRecorder.isTypeSupported(t),
  );
  if (!format) throw Error("No encoder");
  const stream = canvas.captureStream(15);
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType: format, videoBitsPerSecond: 4600000 });
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    throw e;
  }
  const parts: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size) parts.push(e.data);
  };
  const timer = window.setInterval(frame, 80);
  let stopped = false;
  const stop = () => {
    window.clearInterval(timer);
    if (recorder.state !== "inactive") recorder.stop();
    stream.getTracks().forEach((t) => t.stop());
  };
  recorder.onstop = () => {
    stop();
    if (!stopped) onReady(parts.length ? new Blob(parts, { type: format.split(";")[0] }) : null);
  };
  recorder.onerror = () => {
    stopped = true;
    stop();
    onReady(null);
  };
  const start = performance.now();
  function frame() {
    const t = (performance.now() - start) / 1000;
    if (t >= 10) {
      stop();
      return;
    }
    drawCard(ctx, { ...card, prompt: t < 8 ? Math.ceil(8 - t) + " seconds left" : "Play at MorphChainGame.com" });
    ctx.fillStyle = "#1d1c2b";
    ctx.fillRect(180, 1780, 720 * Math.max(0, 1 - t / 8), 14);
  }
  frame();
  try {
    recorder.start();
  } catch (e) {
    stop();
    throw e;
  }

  return () => {
    stopped = true;
    stop();
  };
}

export function CardTools({
  card,
  video = false,
  board = "site",
}: {
  card: Art;
  video?: boolean;
  board?: Board | "site";
}) {
  const [story, setStory] = useState(false);
  const [busy, busySet] = useState(false);
  const [error, setError] = useState("");
  const stop = useRef<() => void>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<File | null>(null);
  const name = card.name.toLowerCase().replace(/ /g, "-");
  const data = JSON.stringify(card);
  useEffect(() => {
    const c = canvas.current!;
    let stale = false;
    setImage(null);
    setError("");
    busySet(false);
    function paint() {
      if (stale) return;
      try {
        drawCard(c.getContext("2d")!, JSON.parse(data));
        c.toBlob((blob) => {
          if (stale) return;
          if (blob) setImage(new File([blob], name + (story ? "-story" : "") + ".png", { type: "image/png" }));
          else setError("Image unavailable. Try copying the text.");
        }, "image/png");
      } catch {
        setError("Try copying the text in this browser.");
      }
    }
    document.fonts.ready.then(paint);
    return () => {
      stale = true;
      stop.current?.();
    };
  }, [data, story, name]);
  const canShare = image && navigator.canShare?.({ files: [image] });
  function clip() {
    busySet(true);
    setError("");
    try {
      stop.current = recordStory(card, (file) => {
        busySet(false);
        if (file) {
          download(file, name + (file.type === "video/mp4" ? ".mp4" : ".webm"));
          count("card", board);
        } else setError("Video unavailable. Save a Story image instead.");
      });
    } catch {
      busySet(false);
      setError("Video unavailable. Save a Story image instead.");
    }
  }
  return (
    <div className="card-tools">
      <div className="tabs full">
        <button aria-pressed={!story} onClick={() => setStory(false)}>
          Square
        </button>
        <button aria-pressed={story} onClick={() => setStory(true)}>
          Story
        </button>
      </div>
      <canvas
        ref={canvas}
        role="img"
        aria-label={card.name + " · " + card.headline + " · " + card.detail}
        width="1080"
        height={story ? 1920 : 1080}
      />
      <div className="share-actions">
        <button
          className="subtle"
          disabled={!image}
          onClick={() => {
            download(image, image.name);
            count("card", board);
          }}
        >
          <Download />
          Save image
        </button>
        {canShare && (
          <button
            className="subtle"
            onClick={async () => {
              try {
                await navigator.share({ files: [image] });
                count("share", board);
              } catch (e) {
                if ((e as Error).name !== "AbortError") setError("Try saving the image first.");
              }
            }}
          >
            <Share2 />
            Share image
          </button>
        )}
        {video && typeof MediaRecorder !== "undefined" && (
          <button disabled={busy} className="subtle" onClick={clip}>
            <Video />
            {busy ? "Recording 10s…" : "Save vertical clip"}
          </button>
        )}
      </div>
      {error && <small role="status">{error}</small>}
    </div>
  );
}

export function Milestone({
  name,
  headline,
  detail,
  kind,
  link = "",
  label,
}: {
  name: string;
  headline: string;
  detail: string;
  kind: string;
  link?: string;
  label: string;
}) {
  const [open, toggle] = useState(false);
  return (
    <details className="milestone" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>
        <Share2 />
        {label}
      </summary>
      {open && (
        <>
          <CopyAction
            native
            label="Share text"
            text={[name, headline, detail, publicSite + "/" + link + "?src=" + kind].join("\n")}
          />
          <CardTools card={{ name, kicker: "MORPH  GAMES", headline, detail }} />
        </>
      )}
    </details>
  );
}

export function Duo({ day }: { day: string }) {
  const c = loadGameState(4),
    g = loadGridGameState(day);
  if (c?.date !== day || !c.won || !g?.isWin || g.rules !== "colors") return null;
  return (
    <Milestone
      name="Daily Duo"
      kind="duo"
      label="Share Daily Duo"
      headline={"Both solved · #" + edition(day)}
      detail={c.moves.length + " Chain moves  ·  " + g.score + " Grid points"}
    />
  );
}

export type ResultData = {
  board: Board;
  day: string;
  daily: boolean;
  past: boolean;
  score: number;
  hard?: boolean;
  targetHard?: boolean;
  target?: number;
  won: boolean;
  standard?: boolean;
};
function Comparison({ board, day }: { board: Board; day: string }) {
  const account = useSyncExternalStore(subscribeAccount, currentAccount);
  const [percent, set] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    set(null);
    if (client && account.status === "synced")
      void client.rpc("morph_percentile", { p_board: board, p_day: day }).then(({ data }) => {
        if (live && typeof data === "number") set(data);
      });
    return () => {
      live = false;
    };
  }, [account.status, account.user?.id, board, day]);
  if (percent === null) return null;
  return <p className="replay-note">Ahead of {percent}% of other synced finishes in this mode today.</p>;
}

export function ResultShare({ info, share }: { info: ResultData; share: string }) {
  const [cards, setCards] = useState(false);
  const { score, board, day, hard, past, daily, won, target } = info;
  const chain = board !== "grid";
  const name = chain ? "Morph Chain" : "Morph Grid";
  const lines = share.split("\n");
  const challenge = (daily || past) && info.standard !== false;
  const url = challenge
    ? publicSite + datedPath(board, day, won ? score : undefined, hard) + "&src=challenge"
    : lines[lines.length - 1];
  const call = won
    ? chain
      ? "Can you match my " + score + (score === 1 ? " move?" : " moves?")
      : "Can you beat " + score + " points in 15 moves?"
    : "Can you solve it?";
  const text = lines
    .slice(0, -1)
    .concat(challenge ? [call, url] : [url])
    .join("\n");
  const colors = lines
    .filter((t) => /^[🟩⬜🟦🟪🩷🟥🟧]+$/u.test(t))
    .map((t) => Array.from(t).map((v) => shades.find((s) => s.icon === v)?.fill ?? "#f4f0e7"));
  const card = {
    name,
    kicker: challenge
      ? (past ? "ARCHIVE" : "DAILY") + "  ·  #" + edition(day) + (chain ? "  ·  " + board + "L" : "")
      : daily ? "EARLIER RULES" : "PRACTICE",
    headline: chain ? (won ? score + (score === 1 ? " move" : " moves") : "Out of moves") : score + " points",
    detail: chain
      ? lines[lines.length - 2].split(" · ").slice(1).join(" · ") + (hard ? " · Hard" : "")
      : lines[1],
    palette: colors,
    rows: colors.map((r) => r.map(() => "")),
  };
  return (
    <>
      {target !== undefined && (
        <p className="replay-note">
          {chain && info.targetHard !== hard
            ? "Friend’s target · " + target + " moves in " + (info.targetHard ? "Hard" : "standard") + " mode"
            : won
              ? compareScore(board, target, score)
              : "Friend’s target · " + target}
        </p>
      )}
      {daily && won && info.standard !== false && <Comparison board={board} day={day} />}
      <section className="share-actions">
        <CopyAction text={text} label="Share result" native board={board} />
        {challenge && (
          <CopyAction text={[lines[0], call, url].join("\n")} label="Challenge a friend" board={board} />
        )}
        <button className="subtle" aria-expanded={cards} onClick={() => setCards(!cards)}>
          <Download />
          Result card
        </button>
        {daily && challenge && (
          <Link className="subtle" to="/friends">
            <Users />
            Friends
          </Link>
        )}
      </section>
      {cards && <CardTools card={card} board={board} />}
      {daily && won && <Duo day={day} />}
    </>
  );
}
