import { Milestone } from "./Sharing";
import { useRef, useState, type ChangeEvent } from "react";
import {
  ALargeSmall, ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, Award, BatteryCharging, BookMarked, BookOpen, CalendarCheck,
  CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Clover, Compass, CornerDownRight,
  Crown, Flame, Footprints, Gem, Goal, Grid2X2, Hourglass, Layers, Library, LightbulbOff, Link2, LockKeyhole,
  Medal, Moon, Mountain, Repeat2, Shield, Sparkles, Star, Sunrise, Swords, Target, Timer, Trophy, Undo2, Zap,
  type LucideIcon,
} from "lucide-react";
import { badgeBackup, badgeList, backupLimit, catalogs, collection, earlierBadges, importBadges } from "@/lib/collection";
import { chainGoals } from "@/lib/chainAchievements";
import { gridTargets } from "@/lib/gridAchievements";
import { COLOR_MOVES } from "@/lib/grid/colors";
import { localData } from "@/lib/localData";
import type { GameStats } from "@/lib/storage";
import type { AwardGame } from "@/lib/awardStore";

const symbols: Record<string, LucideIcon> = {
  first_win: Trophy, first_4l_win: Link2, first_5l_win: Zap, double_swap: ArrowLeftRight, par_buster: Star,
  unassisted: LightbulbOff, perfect_solve: Gem, double_perfect: Crown, three_under_par: Sparkles,
  ten_under_par: Target, no_detours: Goal, comeback_kid: Undo2, close_call: Hourglass,
  speed_solver: Timer, blitz_solver: Zap, instant_win: Clock, consistent_speed: Footprints,
  streak_starter: Flame, week_warrior: Swords, fortnight_fighter: Shield, daily_devotee: CalendarDays,
  streak_guardian: Mountain, streak_legend: Crown, both_lengths: Layers, daily_sweep: Star,
  morning_person: Sunrise, night_owl: Moon, weekend_warrior: CalendarCheck, hard_mode_hero: Shield,
  hard_mode_streak_3: Swords, hard_mode_streak_7: Mountain, hard_mode_perfect: Gem, hard_mode_both: Trophy,
  vowel_master: ALargeSmall, consonant_king: Crown, recovery_expert: Undo2, clutch_player: Hourglass,
  explorer: Compass, word_collector: Library, lexicon_master: BookOpen, palindrome_path: Repeat2, lucky_seven: Clover,
  first_layer: Layers, three_layers: Sparkles, full_spectrum: Star, grid_century: Trophy,
  grid_platinum: Gem, grid_solo: LightbulbOff,
  first_grid_win: Grid2X2, efficient_solver: Goal, speedster: Timer, word_hunter: Target, long_word_finder: BookOpen,
  power_player: Zap, supercharged: BatteryCharging, corner_start: CornerDownRight, diagonal_master: Sparkles, perfect_grid: Gem,
  clutch_victory: Hourglass, monster_chain: BookMarked, no_reuse_win: Layers, speed_demon: Flame, minimalist: Crown,
};

const numbers: Record<string, number> = {
  first_4l_win: 4, first_5l_win: 5, first_grid_win: COLOR_MOVES, three_layers: gridTargets.triple,
  full_spectrum: gridTargets.spectrum, grid_century: gridTargets.century, grid_platinum: gridTargets.platinum,
  long_word_finder: gridTargets.longWord, monster_chain: gridTargets.monster, supercharged: gridTargets.chargedWord,
};

function Emblem({ id, earned }: { id: string; earned: boolean }) {
  const Symbol = symbols[id] ?? Medal;
  const number = chainGoals[id]?.[1] ?? numbers[id];
  return <span aria-hidden="true" className={"emblem" + (earned ? " collected" : "")}>
    <Symbol />
    {number > 1 && <span>{number}</span>}
  </span>;
}

function dateLabel(day: string | null) {
  if (!day) return "Earned";
  return "Earned " + new Date(day + "T12:00Z").toLocaleDateString("en-US", {
    year: "numeric", month: "short", day: "numeric", timeZone: "UTC",
  });
}

const perPage = 12;
export function BadgeShelf({ game, stats, streak, day }: {
  game: AwardGame; stats: GameStats; streak: number; day?: string;
}) {
  const [selectedId, select] = useState("");
  const book = collection(game);
  const badges = badgeList(game, book, stats, streak, day);
  const earlier = earlierBadges(game, book);
  const earned = badges.filter(b => b.earned).length;
  const selected = badges.find(b => b.id === selectedId) ?? badges[0];
  const index = badges.indexOf(selected);
  const page = Math.floor(index / perPage);
  const pages = Math.ceil(badges.length / perPage);
  const entries = badges.slice(page * perPage, (page + 1) * perPage);
  const remaining = badges.filter(b => !b.earned && !b.note);
  const next = badges.slice(index + 1).find(b => !b.earned && !b.note) ?? remaining[0];
  const { progress } = selected;
  return <section className="shelf" aria-label="Achievements">
    <h3 className="badge-head">Achievements <span>{earned} / {badges.length}</span></h3>
    <div className="shelf-meter"><i style={{ width: 100 * earned / badges.length + "%" }} /></div>
    <div className="shelf-tools">
      {!next ? <b>{earned === badges.length ? "Collection complete!" : "New chance tomorrow"}</b> : next === selected ? <b>Final goal</b> :
        <button onClick={() => select(next.id)}><Target /> Next goal</button>}
      <div>
        <button aria-label="Previous badge page" disabled={page === 0}
          onClick={() => select(badges[(page - 1) * perPage].id)}><ChevronLeft /></button>
        {page + 1} / {pages}
        <button aria-label="Next badge page" disabled={page === pages - 1}
          onClick={() => select(badges[(page + 1) * perPage].id)}><ChevronRight /></button>
      </div>
    </div>
    <div className="badge-tray">
      {entries.map(b => <button key={b.id} aria-label={b.title + (b.earned ? ", earned" : ", locked")}
        aria-pressed={b === selected} title={b.title} onClick={() => select(b.id)}>
        <Emblem id={b.id} earned={b.earned} />
      </button>)}
    </div>
    <div className="badge-info" aria-live="polite" aria-atomic="true">
      <strong>{selected.title}</strong>
      <p>{selected.description}</p>
      {selected.earned ? <small><Check /> {dateLabel(selected.day)}</small> :
        progress ? <small><progress value={progress.value} max={progress.target} aria-label={selected.title} />
          {progress.today && "Today · "}{progress.value} / {progress.target} {progress.unit}</small> :
          <small><LockKeyhole /> {selected.note ?? "Still to earn"}</small>}
    </div>
    {selected.earned && <Milestone kind="badge" name={game==="chain"?"Morph Chain":"Morph Grid"} headline={selected.title}
      detail={dateLabel(selected.day)} label="Share achievement" link={game}/>}
    {earlier.length > 0 && <details className="badge-files archive">
      <summary>Earlier achievements · {earlier.length} <ChevronDown /></summary>
      <p>These badges were earned under earlier rules and are saved separately from the current total.</p>
      <ul>{earlier.map(b => <li key={b.id}>
        <Emblem id={b.id} earned /><b>{b.title}</b><small>{dateLabel(b.day)}</small>
      </li>)}</ul>
    </details>}
  </section>;
}

export function BadgeFiles({ day, refresh }: { day: string; refresh: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  function download() {
    const blob = new Blob([badgeBackup()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Morph-Badges-" + day + ".json";
    file.current?.parentElement?.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    setMessage("Backup prepared. Keep the JSON file to restore your badges.");
  }
  async function restore(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    try {
      if (selected.size > backupLimit) throw new Error();
      const count = importBadges(await selected.text());
      refresh();
      setMessage(count ? count + (count === 1 ? " badge added." : " badges added.") : "All those badges are already here.");
    } catch {
      setMessage("Choose a valid Morph badge backup. No badges were added.");
    }
  }
  return <details className="badge-files">
    <summary>Back up or restore badges <ChevronDown /></summary>
    <p>Move earned badges from both games between devices. Restoring adds missing badges. The file contains badges only. Sign in to sync daily puzzles and stats.</p>
    <div>
      <button className="subtle" onClick={download}><ArrowDownToLine /> Save file</button>
      <button className="subtle" onClick={() => file.current?.click()}><ArrowUpFromLine /> Restore</button>
      <input hidden type="file" aria-label="Badge backup file" accept=".json,application/json" ref={file} onChange={restore} />
    </div>
    {message && <p role="status">{message}</p>}
  </details>;
}

const highlights = ["grid_platinum", "three_layers", "grid_solo", "grid_century", "supercharged",
  "double_perfect", "hard_mode_perfect", "perfect_grid", "perfect_solve", "double_swap", "unassisted",
  "hard_mode_both", "week_warrior", "both_lengths", "monster_chain", "clutch_victory", "first_grid_win", "first_win"];

export function MoveBadges({ ids }: { ids: string[] }) {
  const lead = highlights.find(id => ids.includes(id)) ?? ids[0];
  if (!catalogs.grid[lead]) return null;
  return <small className="move-badge"><Award /> Unlocked {catalogs.grid[lead].title}
    {ids.length > 1 && " +" + (ids.length - 1)}</small>;
}

export function RoundBadges({ game, awards, fresh }: { game: AwardGame; awards?: string[]; fresh: boolean }) {
  const catalog = catalogs[game];
  const ids = [...new Set(Array.isArray(awards) ? awards : [])]
    .filter(id => typeof id === "string" && Object.prototype.hasOwnProperty.call(catalog, id));
  if (!ids.length) return null;
  const lead = highlights.find(id => ids.includes(id)) ?? ids[0];
  const others = ids.filter(id => id !== lead);
  return <details className="prizes">
    <summary>
      <Emblem id={lead} earned />
      <span><small>{fresh ? "Unlocked" : "Earned this round"}{others.length ? " · +" + others.length + " more" : ""}</small>
        <strong>{catalog[lead].title}</strong></span>
      <ChevronDown />
    </summary>
    <p>{catalog[lead].description}</p>
    {others.map(id => <div key={id} className="prize-row">
      <Emblem id={id} earned /><div><b>{catalog[id].title}</b><p>{catalog[id].description}</p></div>
    </div>)}
  </details>;
}

export function SaveStatus() {
  return localData.isTemporary()
    ? <p className="save-status warning">Storage is unavailable. Back up badges in Stats before leaving this tab.</p>
    : <p className="save-status"><Award /> Badges saved in this browser</p>;
}
