import { effect, getAudioContext, undoSound } from "../gameAudio";

// The rising pitch follows the length of the trace, including after a backtrack.
const steps = [.63, .71, .79, .94, 1.06, 1.19, 1.26, 1.41];
export const playTileSelect = (index: number) =>
  void effect("glass", "touch", steps[Math.min(index, steps.length - 1)], .33);
export const playBacktrack = undoSound;
export const playInvalidMove = () => void effect("return", "move", 1.32, .52);
export const playWordSubmit = (length: number, bonus = false) =>
  void effect("bloom", "move", bonus ? 1.28 : 1 + Math.min(3, length - 4) * .055, bonus ? .73 : .58);
export const playTileUpgrade = (tier: "orange" | "blue" = "orange") =>
  void effect("bloom", "move", tier === "blue" ? 1.12 : 1, .75);
export const initAudio = () => { getAudioContext(); };
