import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { recoverAwards } from "./lib/collection";
import { getEasternDateString } from "./lib/dateUtils";
import "./play.css";
import "./finish.css";

recoverAwards(getEasternDateString());

createRoot(document.getElementById("root")!).render(<App />);
