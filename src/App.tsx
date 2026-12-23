import { lazy, Suspense, useEffect, useLayoutEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { PageMargins } from "./components/play/Artwork";
import GameSelector from "./pages/GameSelector";
import { getDailySequenceNumber, getEasternDateString, nextResetTime } from "./lib/dateUtils";
import { preferences, isPreference, changePreference, effectsVolume, saveVolume, type Preference } from "./lib/preferences";
import { preloadEffects, setEffectsEnabled, setEffectsVolume } from "./lib/gameAudio";
import PreferencesPanel from "./components/play/PreferencesPanel";
import Help from "./pages/Privacy";
import { Header, Rules, Stats } from "./components/play/Club";

const Chain = lazy(() => import("./pages/Index"));
const Grid = lazy(() => import("./pages/MorphGrid"));

function App() {
  const [day, setDay] = useState(getEasternDateString);
  const [panel, setPanel] = useState<"chain" | "grid" | "stats" | "settings" | null>(null);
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
      <PageMargins />
      <Header dark={dark} sound={sound} onDark={() => toggle("dark")} onSettings={() => setPanel("settings")}
        onSound={() => toggle("sound")} onStats={() => setPanel("stats")} />
      <Suspense fallback={<div className="loading" role="status">Setting up your puzzle…</div>}>
        <Routes>
          <Route path="/" element={<GameSelector {...props} />} />
          <Route path="/chain" element={<Chain key={day} {...props} />} />
          <Route path="/grid" element={<Grid key={day} {...props} />} />
          <Route path="/support" element={<Help />} />
          <Route path="/privacy" element={<Help privacy />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {panel === "settings" && <PreferencesPanel values={values} toggle={toggle} volume={volume}
        onVolume={v => setVolume(saveVolume(v))} close={() => setPanel(null)} />}
      {panel === "stats" && <Stats day={day} close={() => setPanel(null)} />}
      {(panel === "chain" || panel === "grid") && <Rules game={panel} close={() => setPanel(null)} />}
    </BrowserRouter>
  );
}
export default App;
