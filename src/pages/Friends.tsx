import { useState, useEffect, useSyncExternalStore, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Trophy, RefreshCw } from "lucide-react";
import { client, currentAccount, subscribeAccount } from "@/lib/player/account";
import { edition, boardPath, publicSite, type Board } from "@/lib/links";
import { CopyAction } from "@/components/play/Sharing";

type Group = { club: string; nickname: string };
type Score = { nickname: string; mine: boolean; score: number | null; hard: boolean };
export default function Friends({ day, login }: { day: string; login: () => void }) {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const invite = /^#join=([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i.exec(hash)?.[1]?.toLowerCase();
  const { user, status } = useSyncExternalStore(subscribeAccount, currentAccount);
  const [groups, list] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [active, select] = useState("");
  const [scores, show] = useState<Score[]>([]);
  const [board, play] = useState<Board>("4");
  const [message, report] = useState("");
  const [busy, wait] = useState(false);
  const [leaving, leave] = useState(false);
  const [tick, refresh] = useState(0);
  const [ready, setReady] = useState(false);
  const id = user?.id;
  const selected = groups.find((g) => g.club === active);
  const joining = invite && !groups.some((g) => g.club === invite);
  useEffect(() => {
    if (!client || !id) return;
    let live = true;
    void client
      .from("morph_members")
      .select("club,nickname")
      .eq("player", id)
      .order("joined")
      .then(({ data, error }) => {
        if (!live) return;
        if (error) {
          report("Couldn’t check groups. Try again when connected.");
          return;
        }
        setReady(true);
        list(data);
        select(
          (current) =>
            data.find((g) => g.club === invite)?.club ??
            data.find((g) => g.club === current)?.club ??
            data[0]?.club ??
            "",
        );
      });
    return () => {
      live = false;
    };
  }, [id, invite, tick]);
  useEffect(() => {
    if (!client || !active || !id) return;
    let live = true;
    show([]);
    void client.rpc("morph_scores", { p_club: active, p_board: board }).then(({ data, error }) => {
      if (!live) return;
      if (error) report("Couldn’t load scores. Tap refresh to retry.");
      else
        show(
          (data as Score[]).sort((a, b) =>
            a.score === b.score
              ? a.nickname.localeCompare(b.nickname)
              : a.score === null
                ? 1
                : b.score === null
                  ? -1
                  : (board === "grid" ? -1 : 1) * (a.score - b.score),
          ),
        );
    });
    return () => {
      live = false;
    };
  }, [active, board, id, status, tick]);
  async function enter(e: FormEvent) {
    e.preventDefault();
    if (busy || !id || !client || !ready) return;
    wait(true);
    report("");
    const { data, error } = await client.rpc("morph_join", {
      p_name: name.trim(),
      p_invite: joining ? invite : null,
    });
    wait(false);
    if (error) {
      report(
        error.code === "23505"
          ? "That nickname is already taken."
          : error.message === "Unknown group"
            ? "That invitation is no longer active."
            : error.message === "Group full"
              ? "This group is full."
              : error.message === "Group limit"
                ? "Leave another group before joining."
                : "Couldn’t save. Check your connection.",
      );
      return;
    }
    setName("");
    select(data);
    list((old) => [...old, { club: data, nickname: name }]);
    if (hash) navigate("/friends", { replace: true });
    refresh((v) => v + 1);
  }
  async function remove() {
    if (!active || !id || busy) return;
    wait(true);
    const { error } = await client.from("morph_members").delete().eq("club", active).eq("player", id);
    wait(false);
    if (error) {
      report("Couldn’t leave. Please retry.");
      return;
    }
    leave(false);
    select("");
    show([]);
    list(groups.filter((g) => g.club !== active));
    if (hash) navigate("/friends", { replace: true });
    refresh((v) => v + 1);
  }
  return (
    <main className="help-page discover chain friends">
      <h1>Friend leaderboard</h1>
      <p>
        {invite ? "You've been invited to a private group. " : ""}Compare today’s synced scores with friends. Each
        group resets at midnight Eastern.
      </p>
      {!id ? (
        <>
          <button className="primary" onClick={login}>
            Sign in or create account
          </button>
          <p>
            Prefer to play as a guest?{" "}
            <Link className="guide-link" to="/share">
              Send a puzzle instead
            </Link>
          </p>
        </>
      ) : (
        <>
          {selected && !joining && (
            <section className="week-board">
              <div className="group-choice">
                <select
                  aria-label="Choose a group"
                  value={active}
                  onChange={(e) => {
                    select(e.target.value);
                    leave(false);
                    if (hash) navigate("/friends", { replace: true });
                  }}
                >
                  {groups.map((g) => (
                    <option key={g.club} value={g.club}>
                      Group {g.club.slice(0, 5).toUpperCase()} · {g.nickname}
                    </option>
                  ))}
                </select>
                <button
                  className="tool"
                  aria-label="Refresh leaderboard"
                  onClick={() => {
                    report("");
                    refresh((v) => v + 1);
                  }}
                >
                  <RefreshCw />
                </button>
              </div>
              <div className="tabs full">
                {(["4", "5", "grid"] as const).map((b) => (
                  <button key={b} aria-pressed={board === b} onClick={() => play(b)}>
                    {b === "grid" ? "Grid" : b + " letters"}
                  </button>
                ))}
              </div>
              <small>
                #{edition(day)} · {board === "grid" ? "Highest score wins" : "Fewest moves wins"} · Ties share
                rank
              </small>
              {scores.map((s, i) => {
                const rank = scores.findIndex((other) => s.score === other.score) + 1;
                return (
                  <div className="rank" key={s.nickname}>
                    <b>{s.score === null ? "–" : rank === 1 ? <Trophy /> : rank}</b>
                    <span>
                      {s.nickname}
                      {s.mine ? " (you)" : ""}
                      {s.hard && s.score !== null ? " · Hard" : ""}
                    </span>
                    <b>{s.score === null ? "—" : s.score + (board === "grid" ? " pts" : " moves")}</b>
                  </div>
                );
              })}
              <Link className="primary" to={boardPath(board)}>
                Play today’s {board === "grid" ? "Grid" : "Chain"}
              </Link>
              <div className="share-actions">
                <CopyAction
                  native
                  text={
                    "Join my private Morph Games leaderboard\n" +
                    publicSite +
                    "/friends?src=friends#join=" +
                    active
                  }
                  label="Invite friends"
                />
                <button className="subtle" onClick={() => leave(!leaving)}>
                  {leaving ? "Cancel" : "Leave"}
                </button>
              </div>
              {leaving && (
                <button className="subtle" onClick={remove} disabled={busy}>
                  Confirm leaving this group
                </button>
              )}
            </section>
          )}
          {message && <p role="alert">{message}</p>}
          {!ready && (
            <button className="subtle" onClick={() => refresh((v) => v + 1)}>
              Check groups again
            </button>
          )}
          {ready && (
            <details className="group-form" open={!selected || joining}>
              <summary>{joining ? "Join group " + invite.slice(0, 5).toUpperCase() : "Create a group"}</summary>
              <form onSubmit={enter}>
                <p>
                  Members see your nickname, daily scores and mode. Anyone with the invite can join. Use a
                  nickname without personal information.
                </p>
                <label>
                  Nickname{" "}
                  <input
                    autoComplete="off"
                    placeholder="2–16 letters or digits"
                    value={name}
                    maxLength={16}
                    onChange={(e) => setName(e.target.value)}
                    pattern="[A-Za-z0-9]{2,16}"
                    required
                  />
                </label>
                <button className="primary" disabled={busy}>
                  {joining ? "Join leaderboard" : "Create leaderboard"}
                </button>
                {joining && (
                  <Link to="/friends" replace>
                    Decline invitation
                  </Link>
                )}
              </form>
            </details>
          )}
        </>
      )}
    </main>
  );
}
