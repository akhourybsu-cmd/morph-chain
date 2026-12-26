import { lazy, Suspense, useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { PageMeta } from "./components/play/PageMeta";
import { PageMargins } from "./components/play/Artwork";
import { syncText, currentAccount, subscribeAccount, startAccounts, dismissRecovery, refreshPlayer, type Mode } from "./lib/player/account";
import GameSelector from "./pages/GameSelector";
import { getDailySequenceNumber, getEasternDateString, nextResetTime } from "./lib/dateUtils";
import { preferences, isPreference, changePreference, effectsVolume, saveVolume, type Preference } from "./lib/preferences";
import { preloadEffects, setEffectsEnabled, setEffectsVolume } from "./lib/gameAudio";
import { Header } from "./components/play/Header";
import { ProgressGate } from "./components/play/ProgressGate";

const AccountPanel = lazy(() => import("./components/play/AccountPanel"));
const PreferencesPanel = lazy(() => import("./components/play/PreferencesPanel"));
const Help = lazy(() => import("./pages/Privacy"));
const Rules = lazy(() => import("./components/play/Club").then(module => ({ default: module.Rules })));
const Stats = lazy(() => import("./components/play/Club").then(module => ({ default: module.Stats })));

const Discover=lazy(()=>import("./pages/Discover"));
const SharePuzzle=lazy(()=>import("./pages/SharePuzzle"));
const Friends=lazy(()=>import("./pages/Friends"));
const Admin = lazy(() => import("./pages/Admin"));
const Chain = lazy(() => import("./pages/Index"));
const Kids = lazy(() => import("./pages/Kids"));
const Grid = lazy(() => import("./pages/MorphGrid"));

function App() {
  const [day, setDay] = useState(getEasternDateString);
  const account = useSyncExternalStore(subscribeAccount,currentAccount);
  const [panel, setPanel] = useState<"chain" | "grid" | "stats" | "settings" | Mode | null>(() =>
    window.location.pathname === "/signup" ? "create" : window.location.pathname === "/login" ? "login" : null);
  useEffect(startAccounts,[]);
  useEffect(() => { if (account.recovery) setPanel("reset"); },[account.recovery]);
  function openPlayer() {
    if (account.user) refreshPlayer();
    setPanel("login");
  }
  function openStats() {
    if (account.user) refreshPlayer();
    setPanel("stats");
  }
  const [volume, setVolume] = useState(effectsVolume);
  const [values, setValues] = useState(preferences);
  const { dark, sound, reduce, cues } = values;
  function toggle(key: Preference) {
    setValues(changePreference(key, !values[key]));
  }
  useEffect(() => {
    const refresh = () => setDay(getEasternDateString());
    const sync = (event?: StorageEvent) => {
      if (!event || isPreference(event.key)) {
        setValues(preferences());
        setVolume(effectsVolume());
      }
    };
    const resume = () => { refresh(); sync(); };
    const reset = setTimeout(refresh, Math.max(1, nextResetTime(day) - Date.now() + 5));
    const check = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", resume);
    window.addEventListener("storage", sync);
    return () => {
      clearTimeout(reset);
      clearInterval(check);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("storage", sync);
    };
  }, [day]);
  useLayoutEffect(() => setEffectsEnabled(sound), [sound]);
  useLayoutEffect(() => setEffectsVolume(volume), [volume]);
  useEffect(() => { if (sound) preloadEffects(); }, [sound]);
  useLayoutEffect(() => {
    const root = document.documentElement.dataset;
    root.theme = dark ? "night" : "day";
    root.motion = reduce ? "reduce" : "default";
    root.cues = cues ? "more" : "default";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1c1b2c" : "#faf8f1");
  }, [dark, reduce, cues]);
  const props = { day, number: getDailySequenceNumber("2025-10-06", day), sound, help: setPanel };
  return (
    <BrowserRouter>
      <PageMeta />
      <PageMargins />
      <Header dark={dark} sound={sound} onDark={() => toggle("dark")} onSettings={() => setPanel("settings")}
        onSound={() => toggle("sound")} onStats={openStats} onAccount={openPlayer}
        signedIn={!!account.user} waiting={account.status==="waiting"} />
      <Suspense fallback={<div className="loading" role="status">Setting up your puzzle…</div>}>
        <ProgressGate restoring={account.restoring}>
        <Routes key={account.version}>
          <Route path="/" element={<GameSelector {...props} />} />
          <Route path="/chain" element={<Chain key={day} {...props} />} />
          <Route path="/kids" element={<Kids key={day} day={day} sound={sound} volume={volume} />} />
          <Route path="/grid" element={<Grid key={day} {...props} />} />
          {["/how-to-play","/strategy","/archive","/week"].map(path=>
            <Route key={path} path={path} element={<Discover key={path+day} day={day}/>}/>)}
          <Route path="/share" element={<SharePuzzle key={day} day={day}/>}/>
          <Route path="/friends" element={<Friends key={day} day={day} login={openPlayer}/>}/>
          <Route path="/admin" element={<Admin login={openPlayer} signedIn={!!account.user} />} />
          <Route path="/rules" element={<Navigate to="/how-to-play" replace/>}/>
          <Route path="/support" element={<Help />} />
          <Route path="/privacy" element={<Help privacy />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </ProgressGate>
      </Suspense>
      <Suspense fallback={<div className="loading" role="status">Opening panel…</div>}>
      {panel === "settings" && <PreferencesPanel playerId={account.user?.id} values={values} toggle={toggle} volume={volume}
        onVolume={v => setVolume(saveVolume(v))} close={() => setPanel(null)} />}
      {panel === "stats" && <Stats day={day} close={() => setPanel(null)} account={openPlayer}
        player={account.user ? syncText[account.status] : null} />}
      {(panel === "create" || panel === "login" || panel === "forgot" || panel === "reset") &&
        <AccountPanel key={panel} account={account} initial={panel} day={day}
          close={() => { dismissRecovery(); setPanel(null); }} stats={() => { dismissRecovery(); openStats(); }} />}
      {(panel === "chain" || panel === "grid") && <Rules game={panel} close={() => setPanel(null)} />}
      </Suspense>
    </BrowserRouter>
  );
}
export default App;
