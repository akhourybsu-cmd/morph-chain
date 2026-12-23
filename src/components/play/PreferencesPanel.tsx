import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Check, Eye, Moon, Sparkles, Volume2 } from "lucide-react";
import type { Preference, Preferences } from "@/lib/preferences";
import { localData } from "@/lib/localData";
import { Modal } from "./Club";

const options = [
  { key: "sound", title: "Sound effects", description: "Hear letters, moves and results.", Icon: Volume2 },
  { key: "dark", title: "Dark theme", description: "Use a darker board in both games.", Icon: Moon },
  { key: "cues", title: "Extra tile cues", description: "Check marks for matches in Chain and bold level numbers in Grid.", Icon: Eye },
  { key: "reduce", title: "Reduce motion", description: "Skip tile, button and badge animations.", Icon: Sparkles },
] as const;

export default function PreferencesPanel({ values, toggle, close }: {
  values: Preferences; toggle: (key: Preference) => void; close: () => void;
}) {
  const [motion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)"));
  const [system, setSystem] = useState(motion.matches);
  useEffect(() => {
    const update = () => setSystem(motion.matches);
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, [motion]);
  return <Modal title="Settings" accent={useLocation().pathname === "/grid" ? "grid" : "chain"} close={close}>
    <div className="preferences">
      {options.map(({ key, title, description, Icon }) => {
        const enforced = key === "reduce" && system;
        const checked = values[key] || enforced;
        return <button key={key} role="switch" aria-checked={checked} aria-label={title} aria-describedby={"about-" + key}
          disabled={enforced} onClick={() => toggle(key)}>
          <Icon /><span><b>{title}</b>
            <small id={"about-" + key}>{enforced ? "Your device already reduces motion." : description}</small>
          </span><i>{checked && <Check />}</i>
        </button>;
      })}
    </div>
    <p className="muted settings-note" role="status">{localData.isTemporary()
      ? "Changes may only last in this tab. Back up badges in Stats before leaving."
      : "Saved in this browser for both games."}</p>
    <div className="stats-help">
      <Link to="/support" onClick={close}>Help & support</Link>
      <Link to="/privacy" onClick={close}>Privacy policy</Link>
    </div>
  </Modal>;
}
