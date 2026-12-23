import { effect } from "@/lib/gameAudio";
import { useState } from "react";
import { ArrowRight, Check, RotateCcw, Zap } from "lucide-react";

const chain = ["COLD", "CORD", "CARD", "WARD", "WARM"];
const grid = ["G", "R", "D", "I"];
const order = [0, 1, 3, 2];

export function Lesson({ game }: { game: "chain" | "grid" }) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState(false);
  const [mistake, setMistake] = useState(false);
  const done = step === 4;
  const word = chain[step];
  const next = chain[step + 1];
  const change = done ? -1 : [...word].findIndex((letter, i) => letter !== next[i]);
  const ladder = game === "chain";
  const letters = ladder ? [...word] : grid;
  const target = ladder ? change : order[step];
  const prompt = done ? ladder ? "Diamond! You reached WARM in 4 moves." : "5 points! Four letters and a lightning step."
    : ladder ? picked ? "Now pick " + next[change] + " to make " + next + "." : "Tap the " + word[change] + " in " + word + "."
    : "Tap " + grid[target] + (step ? " next." : " to start.");
  function advance() {
    if (step === 3) void effect("bloom", "move", 1, .65);
    else void effect("glass", "touch", .75 + step * .1, .4);
    setStep(step + 1);
    setPicked(false);
    setMistake(false);
  }
  return <section className="lesson" aria-label="Practice example">
    <div className="lesson-top"><b>Try it</b>
      <span>{ladder ? "Goal · WARM" : "Spell GRID"}</span>
      <button aria-label="Restart example" onClick={() => { setStep(0); setMistake(false); setPicked(false); }}>
        <RotateCcw size={17} />
      </button>
    </div>
    <div className="example-turn">
      <div className={ladder ? "demo-row" : "demo-grid"}>
        {letters.map((c, i) => <button key={i} disabled={done} aria-label={"Example tile " + (i + 1) + ", " + c}
          className={!done && i === target ? "choose" : (ladder ? c === "WARM"[i] : order.indexOf(i) < step) ? "good" : ""}
          onClick={() => {
            setMistake(i !== target);
            if (i !== target) return;
            if (ladder) { void effect("key", "touch", 1, .55); setPicked(true); }
            else advance();
          }}>
          {c}{!ladder && c === "I" && <Zap size={14} fill="var(--gold)" />}
        </button>)}
      </div>
      {!done && <ArrowRight size={18} />}
      {done ? <Check size={26} /> : ladder ?
        <button className="demo-key" disabled={!picked} aria-label={"Replace with " + next[change]} onClick={advance}>
          {next[change]}
        </button> : <b className="demo-spelling">{"GRID".slice(0, step)}{"·".repeat(4 - step)}</b>}
    </div>
    <p role="status">{mistake && !done ? "Try the yellow tile. " : ""}{prompt}</p>
  </section>;
}
