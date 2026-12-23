import { readLocal, saveLocal } from "./records";

type DailyClock = { board: "chain4" | "chain5" | "grid"; day: string };

// Never charge players for reading the rules before they start. A separate
// first-touch stamp also covers a reload before the first accepted move.
export function roundClock(
  saved: { startTime?: number; clockStarted?: boolean; hintsUsed?: number },
  moves: number,
  daily?: DailyClock,
) {
  const key = daily && "morph.clock." + daily.board;
  function firstTouch() {
    if (!key) return;
    const prior = readLocal<{ day: string; time: number }>(key);
    if (prior?.day === daily.day && Number.isFinite(prior.time) && prior.time >= 0) return prior.time;
  }
  let started = moves || saved.hintsUsed || saved.clockStarted ? saved.startTime : firstTouch();
  return {
    touch(now = Date.now()) {
      if (started === undefined) {
        started = firstTouch() ?? now;
        if (key) saveLocal(key, { day: daily.day, time: started });
      }
      return started;
    },
    stamp() {
      return started === undefined ? {} : { startTime: started, clockStarted: true };
    },
  };
}
