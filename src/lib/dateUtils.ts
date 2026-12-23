import { fromZonedTime } from "date-fns-tz";

// Unified date utilities for consistent timezone handling across all games
// All games use Eastern timezone for daily puzzle rotation

const EASTERN_TZ = 'America/New_York';

// Missing or reversed clocks cannot establish a speed record.
export function elapsedMs(start?: number, finish?: number) {
  if (!Number.isFinite(start) || !Number.isFinite(finish) || start < 0 || finish < start) return undefined;
  return finish - start;
}

export function easternHour(time: number) {
  return Number(new Date(time).toLocaleString("en-US", {
    timeZone: EASTERN_TZ, hour: "2-digit", hourCycle: "h23",
  }));
}

/**
 * Get today's date string in YYYY-MM-DD format (Eastern timezone)
 */
export function getEasternDateString(): string {
  const now = new Date();
  const year = now.toLocaleString('en-US', { timeZone: EASTERN_TZ, year: 'numeric' });
  const month = now.toLocaleString('en-US', { timeZone: EASTERN_TZ, month: '2-digit' });
  const day = now.toLocaleString('en-US', { timeZone: EASTERN_TZ, day: '2-digit' });
  return `${year}-${month}-${day}`;
}

// The counter and the board switch on the same instant, even on 23/25-hour days.
export function nextResetTime(day: string) {
  const tomorrow = new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10);
  return fromZonedTime(tomorrow + "T00:00:00", EASTERN_TZ).getTime();
}

/**
 * Return a one-based daily sequence number without importing a game's assets
 * or puzzle dictionaries. Date-only UTC arithmetic avoids DST drift.
 */
export function getDailySequenceNumber(launchDate: string, date = getEasternDateString()): number {
  const [launchYear, launchMonth, launchDay] = launchDate.split('-').map(Number);
  const [year, month, day] = date.split('-').map(Number);
  const launch = Date.UTC(launchYear, launchMonth - 1, launchDay);
  const current = Date.UTC(year, month - 1, day);
  const days = Math.floor((current - launch) / (24 * 60 * 60 * 1000));
  return Math.max(1, days + 1);
}

/**
 * Get yesterday's date string from a given date string
 */
export function getYesterday(dateStr: string): string {
  const date = new Date(dateStr + 'T12:00:00Z'); // Use noon to avoid DST issues
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().split('T')[0];
}

/**
 * Check if two dates are consecutive days (date2 is the day after date1)
 */
export function isConsecutiveDay(lastDate: string | null, currentDate: string): boolean {
  if (!lastDate) return false;
  const expected = getYesterday(currentDate);
  return lastDate === expected;
}

/**
 * Check if a date is today (in Eastern timezone)
 */
export function isToday(dateStr: string | null): boolean {
  if (!dateStr) return false;
  return dateStr === getEasternDateString();
}

/**
 * Calculate streak based on last played date
 * Returns: { newStreak, maxStreak }
 */
export function calculateStreak(
  lastPlayedDate: string | null,
  currentStreak: number,
  maxStreak: number,
  todayDate: string
): { newStreak: number; maxStreak: number } {
  // Already played today - no change
  if (lastPlayedDate === todayDate) {
    return { newStreak: currentStreak, maxStreak };
  }
  
  // Consecutive day - increment streak
  if (isConsecutiveDay(lastPlayedDate, todayDate)) {
    const newStreak = currentStreak + 1;
    return { newStreak, maxStreak: Math.max(maxStreak, newStreak) };
  }
  
  // Not consecutive - reset to 1
  return { newStreak: 1, maxStreak: Math.max(maxStreak, 1) };
}

/**
 * Format milliseconds to MM:SS string
 */
export function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
