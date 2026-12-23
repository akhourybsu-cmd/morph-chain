import { effect, getAudioContext } from "../gameAudio";

// Keep repeated key presses quiet. Reserve the longer sounds for accepted moves.
export const playKeyPress = () => void effect("key", "touch", 1.18, .54);
export const playTileFocus = () => void effect("key", "touch", .92, .62);
export const playMorphSuccess = (charged = false) => charged
  ? void effect("bloom", "move", 1.18, .7)
  : void effect("glass", "move", .86, .54);
export const playMorphError = () => void effect("return", "move", 1.32, .52);
export const playWin = () => void effect("bloom", "result", .92, .84);
export const playLose = () => void effect("return", "result", .95, .57);
export const initAudio = () => { getAudioContext(); };
