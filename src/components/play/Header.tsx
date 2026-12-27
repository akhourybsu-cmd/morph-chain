import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Cloud, CloudOff, Moon, Settings, Sun, Trophy, UserRound, Volume2, VolumeX } from "lucide-react";

// Changing modes reloads the document so Kids never inherits an account session.
export function KidsToggle({ active = false }: { active?: boolean }) {
  return <button role="switch" aria-checked={active} aria-label="Kids mode" className="kids-toggle"
    title={active ? "Return to Morph Games" : "Play Morph Chain Kids"}
    onClick={() => window.location.assign(active ? "/" : "/kids")}>
    {active ? "Kids mode" : "Kids"} <i aria-hidden="true" />
  </button>;
}

export function Header({ dark, sound, onDark, onSound, onStats, onSettings, onAccount, signedIn, waiting }: {
  onAccount: () => void; signedIn: boolean; waiting: boolean;
  dark: boolean; sound: boolean; onDark: () => void; onSound: () => void; onStats: () => void; onSettings: () => void;
}) {
  const { pathname } = useLocation();
  const home = pathname === "/";
  const kids = pathname === "/kids";
  return <header className="mast">
    <div className="mast-inner">
      <Link to="/" reloadDocument={kids} className="logo" aria-label="Morph Games home">
        {!home && !kids && <ArrowLeft className="back" />}
        <img src="/morph.svg" width="46" height="40" alt="" />MORPH
      </Link>
      {kids && <KidsToggle active />}
      <div className="tools">
        {!kids && <button className={"tool player-button" + (signedIn ? " connected" : "")} onClick={onAccount}
          aria-label={signedIn ? "Your account" : "Sign in or create account"} aria-haspopup="dialog">
          {waiting ? <CloudOff /> : signedIn ? <Cloud /> : <UserRound />}<span>{signedIn ? "Account" : "Sign in"}</span>
        </button>}
        {!kids && <button onClick={onStats} className="tool stats-button" aria-label="Stats and achievements">
          <Trophy size={20} /><span>Stats</span>
        </button>}
        <button className="tool" onClick={onSound} aria-label={sound ? "Mute sound" : "Enable sound"}>
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button className="tool theme-tool" onClick={onDark} aria-label={dark ? "Use light theme" : "Use dark theme"}>
          {dark ? <Sun /> : <Moon />}
        </button>
        {!kids && <button className="tool" onClick={onSettings} aria-haspopup="dialog" aria-label="Settings"><Settings /></button>}
      </div>
    </div>
  </header>;
}
