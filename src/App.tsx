import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import GameSelector from "./pages/GameSelector";
import { getDailySequenceNumber, getEasternDateString } from "./lib/dateUtils";
import { readLocal, saveLocal } from "./lib/records";
import { Header, Rules, Stats } from "./components/play/Club";

const Chain = lazy(() => import("./pages/Index"));
const Grid = lazy(() => import("./pages/MorphGrid"));

function App() {
  const [day, setDay] = useState(getEasternDateString);
  const [panel, setPanel] = useState<"chain" | "grid" | "stats" | null>(null);
  const [dark, setDark] = useState(() => readLocal<boolean>("morph.dark") ?? false);
  const [sound, setSound] = useState(() => readLocal<boolean>("morph.sound") ??
    readLocal<{ soundEnabled: boolean }>("morph-chain-settings")?.soundEnabled ?? true);
  useEffect(() => {
    const refresh = () => setDay(getEasternDateString());
    const check = setInterval(refresh, 10000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(check);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "night" : "day";
    saveLocal("morph.dark", dark);
    saveLocal("morph.sound", sound);
  }, [dark, sound]);
  const props = { day, number: getDailySequenceNumber("2025-10-06", day), sound, help: setPanel };
  return (
    <BrowserRouter>
      <Header dark={dark} sound={sound} onDark={() => setDark(!dark)}
        onSound={() => setSound(!sound)} onStats={() => setPanel("stats")} />
      <Suspense fallback={<div className="loading" role="status">Setting up your puzzle…</div>}>
        <Routes>
          <Route path="/" element={<GameSelector {...props} />} />
          <Route path="/chain" element={<Chain key={day} {...props} />} />
          <Route path="/grid" element={<Grid key={day} {...props} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {panel === "stats" && <Stats day={day} close={() => setPanel(null)} />}
      {(panel === "chain" || panel === "grid") && <Rules game={panel} close={() => setPanel(null)} />}
    </BrowserRouter>
  );
}
export default App;
