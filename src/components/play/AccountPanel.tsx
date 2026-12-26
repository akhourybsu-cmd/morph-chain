import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, Check, Cloud, CloudOff, Eye, EyeOff, LogOut, RefreshCw, Trophy, UserRound } from "lucide-react";
import { authenticate, syncText, pendingSaves, refreshPlayer, signOut, type Account, type Mode } from "@/lib/player/account";
import { isAdmin } from "@/lib/admin";
import { hasPlay, snapshot } from "@/lib/player/progress";
import { Modal } from "./Club";

const titles: Record<Mode,string> = { login:"Sign in", create:"Create account", forgot:"Reset password", reset:"New password" };
function message(code: string, mode: Mode) {
  if (code==="invalid_credentials") return "That email and password didn’t match. Try again or reset your password.";
  if (code==="email_not_confirmed") return "Check your inbox and confirm your email, then sign in.";
  if (code==="user_already_exists" || code==="email_exists") return "Try signing in or resetting your password for this email.";
  if (code==="weak_password" || code==="same_password") return "Choose a different, stronger password with at least 8 characters.";
  if (code==="email_address_invalid") return "Enter a valid email address.";
  if (code?.startsWith("over_")) return "Too many attempts. Please wait a few minutes and try again.";
  return (mode==="create" ? "Couldn’t create your account." : "Couldn’t complete that request.") + " Check your connection and try again.";
}

export default function AccountPanel({ account, initial, day, close, stats }: {
  account: Account; initial: Mode; day: string; close: () => void; stats: () => void;
}) {
  const [mode,setMode]=useState<Mode>(initial);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [show,setShow]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [copy,setCopy]=useState(true);
  const {user,status}=account;
  const [admin,setAdmin]=useState(false);
  const playerId=user?.id;
  useEffect(()=>{
    let current=true;
    setAdmin(false);
    if (playerId) isAdmin(playerId).then(yes=>{ if (current) setAdmin(yes); });
    return ()=>{ current=false; };
  },[playerId]);
  const creating=mode==="create";
  const resetting=mode==="reset";
  const newPassword=creating || resetting;
  const progress=snapshot(day);
  const offerCopy=creating && !user && hasPlay(progress);
  function change(next: Mode) {
    setMode(next); setError(""); setNotice(""); setShow(false); setPassword(""); setConfirm("");
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(""); setNotice("");
    if (newPassword && password!==confirm) { setError("Passwords don’t match. Re-enter the second password."); return; }
    setBusy(true);
    try {
      const reply=await authenticate(mode,email,password,copy && offerCopy);
      change("login");
      if (reply) setNotice(reply);
      else if (resetting) setNotice("Your password was updated.");
    } catch (err) {
      setError(message((err as {code?:string}).code,mode));
    } finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true); setError("");
    try { await signOut(); change("login"); setEmail(""); setNotice("Signed out. You’re playing as a guest."); }
    catch { setError("Couldn’t sign out. Reconnect and try again."); }
    finally { setBusy(false); }
  }
  const signedIn = user && !resetting;
  return <Modal title={signedIn ? "Your account" : titles[mode]} accent="chain" close={close}>
    <div className="player-form">
      {error && <p className="player-error" role="alert">{error}</p>}
      {notice && <p className="player-note" role="status">{notice}</p>}
      {signedIn ? <>
        <div className="player-id"><UserRound /><b>{user.email}</b></div>
        <div className="player-sync" role="status">
          {status==="waiting" ? <CloudOff /> : <Cloud />}{syncText[status]}
          <button className="tool" onClick={refreshPlayer} disabled={status==="saving"} aria-label="Sync now"><RefreshCw /></button>
        </div>
        {status==="waiting" && <p className="muted">New moves stay on this device until you reconnect. Sync before clearing browser data or switching devices.</p>}
        {!account.restoring && <div className="player-summary">
          <div><b>{progress.chain.overall.won}</b>Chain wins</div>
          <div><b>{progress.grid.gamesCompleted}</b>Grid finishes</div>
          <div><b>{progress.grid.bestColorScore || "—"}</b>Grid best</div>
        </div>}
        <button className="primary" onClick={stats} disabled={account.restoring}><Trophy /> Stats &amp; achievements</button>
        {admin && <Link className="player-link player-admin" to="/admin" onClick={close}><BarChart3 /> Admin console</Link>}
        <button className="player-link" onClick={()=>change("reset")}>Change password</button>
        {pendingSaves() && <p className="muted">Unsynced moves will retry when you sign in here again.</p>}
        <button className="subtle" disabled={busy} onClick={logout}><LogOut /> Sign out</button>
      </> : <>
        {!resetting && mode!=="forgot" && <div className="tabs full">
          {(["login","create"] as const).map(m=><button key={m} type="button" disabled={busy}
            aria-pressed={mode===m} onClick={()=>change(m)}>{titles[m]}</button>)}
        </div>}
        <p className="muted">{resetting ? "Choose a new password for your Morph account." : mode==="forgot"
          ? "Enter your account email to request a reset link."
          : "Keep both games, daily streaks and badges together on every device. You can also play as a guest."}</p>
        <form onSubmit={submit}>
          {!resetting && <label>Email<input required type="email" autoComplete="email" inputMode="email"
            maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} /></label>}
          {mode!=="forgot" && <>
            <label>{newPassword ? "New password" : "Password"}
              <span className="player-password"><input required type={show?"text":"password"}
                minLength={newPassword?8:1} autoComplete={newPassword?"new-password":"current-password"}
                placeholder={newPassword?"At least 8 characters":""} value={password} onChange={e=>setPassword(e.target.value)} />
              <button type="button" onClick={()=>setShow(!show)} aria-label={show?"Hide password":"Show password"}>{show?<EyeOff/>:<Eye/>}</button></span>
            </label>
            {newPassword && <label>Confirm password<input required type={show?"text":"password"} autoComplete="new-password"
              value={confirm} onChange={e=>setConfirm(e.target.value)} /></label>}
          </>}
          {offerCopy && <label className="player-copy"><input type="checkbox" checked={copy} onChange={e=>setCopy(e.target.checked)} />
            Copy this device’s guest progress and badges into my new account.</label>}
          <button className="primary" disabled={busy || account.restoring}>
            {busy ? "Please wait…" : resetting ? "Save password" : mode==="forgot" ? "Send reset link" : titles[mode]}
            {resetting ? <Check /> : <ArrowRight />}
          </button>
        </form>
        {!creating && <button disabled={busy} className="player-link" onClick={()=>change(mode==="login"?"forgot":"login")}>
          {mode==="login" ? "Forgot password?" : user ? "Back to account" : "Back to sign in"}
        </button>}
      </>}
      <div className="stats-help">
        <Link to="/support" onClick={close}>Help &amp; support</Link>
        <Link to="/privacy" onClick={close}>Privacy policy</Link>
      </div>
    </div>
  </Modal>;
}
