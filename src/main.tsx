import { createRoot } from "react-dom/client";
import { directNewVisitors } from "./lib/links";
import { beginVisit } from "./lib/engagement";
import App from "./App.tsx";
import { recoverAwards } from "./lib/collection";
import { getEasternDateString } from "./lib/dateUtils";
import "./play.css";
import "./finish.css";

import "./discover.css";
import { pages } from "./lib/searchPages";

const path = location.pathname.toLowerCase().replace(/(?:\/index)?\.html$/, "").replace(/\/+$/, "") || "/";
if (path !== location.pathname && Object.prototype.hasOwnProperty.call(pages, path)) {
  history.replaceState(history.state, "", path + location.search + location.hash);
}

if (!directNewVisitors()) {
  beginVisit();
  recoverAwards(getEasternDateString());
  createRoot(document.getElementById("root")!).render(<App />);
}
