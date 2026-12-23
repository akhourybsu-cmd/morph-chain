import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getDailyPuzzle,
  getHints,
  isOneLetterDifferent,
} from './gameLogic';
import {
  calculateEndBonuses,
  generateRushShareText,
  getRushDailyPuzzle,
} from './rushLogic';
import {
  calculateGameResult,
  computeResult,
  getPuzzleNumber,
} from './measured/gameLogic';
import { calculateFeedback, determineRoundWinner, validateSequence } from './morphcode/gameEngine';
import { SeededRandom } from './grid/seededRNG';
import { checkConsistency, checkWinCondition } from './alibi/consistencyCheck';
import type { AlibiPuzzle, GridState } from './alibi/types';
import { getEasternDateString } from './dateUtils';

afterEach(() => {
  vi.useRealTimers();
});

describe('Morph Chain', () => {
  it('scores repeated letters without inventing extra present matches', () => {
    expect(getHints('KEEK', 'KEEP')).toEqual(['match', 'match', 'match', 'miss']);
  });

  it('requires exactly one changed letter', () => {
    expect(isOneLetterDifferent('COLD', 'CORD')).toBe(true);
    expect(isOneLetterDifferent('COLD', 'CARD')).toBe(false);
    expect(isOneLetterDifferent('COLD', 'COLD')).toBe(false);
  });

  it('keeps the daily sequence number when the curated list rotates', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-03T12:00:00Z'));
    expect(getDailyPuzzle(4).puzzleIndex).toBe(332);
  });
});

describe('Morph Rush', () => {
  it('starts launch-day puzzle #1 on the first configured word', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2025-10-06T12:00:00Z'));
    expect(getRushDailyPuzzle()).toMatchObject({ puzzleNumber: 1, startWord: 'CARE' });
  });

  it('keeps the puzzle calendar date stable in different device time zones', () => {
    expect(generateRushShareText(1, '2025-10-06', 100, 1, 1, 'daily')).toContain('October 6, 2025');
  });

  it('awards a clean-run bonus only after at least five valid words', () => {
    const word = (value: string) => ({
      word: value,
      timestamp: new Date(),
      baseScore: 100,
      rarityBonus: 0,
      branchBonus: 0,
      multiplier: 1,
      totalScore: 100,
    });
    expect(calculateEndBonuses(['CARE', 'BARE', 'BARK', 'DARK'].map(word), 0).cleanRun).toBe(0);
    expect(calculateEndBonuses(['CARE', 'BARE', 'BARK', 'DARK', 'DARE'].map(word), 0).cleanRun).toBe(100);
  });
});

describe('Measured', () => {
  it('uses each slotted integer in the fixed equation', () => {
    expect(computeResult({ A: 8, B: 7, C: 5, D: 1 })).toBe(60);
    expect(calculateGameResult({ A: 8, B: 7, C: 5, D: 1 }, 60)).toMatchObject({
      score: 100,
      band: 'Dead On',
      isExact: true,
    });
  });

  it('numbers its launch date as puzzle #1', () => {
    expect(getPuzzleNumber('2026-01-06')).toBe(1);
  });
});

describe('Morph Code', () => {
  it('separates exact and shifted symbols', () => {
    expect(calculateFeedback(['circle', 'wave', 'triangle', 'flame'], ['circle', 'triangle', 'flame', 'wave']))
      .toEqual({ exact: 1, shifted: 3 });
  });

  it('rejects repeated symbols and applies the time tiebreaker', () => {
    const pool = ['circle', 'triangle', 'wave', 'flame', 'eye', 'shard'] as const;
    expect(validateSequence(['circle', 'circle', 'triangle', 'flame'], [...pool]).valid).toBe(false);
    expect(determineRoundWinner(true, true, 4, 4, 9000, 12000)).toBe('a');
  });
});

describe('Morph Grid', () => {
  it('can restore the exact random sequence after a saved game', () => {
    const original = new SeededRandom('2026-09-03-morph');
    original.next();
    original.next();
    const savedState = original.getState();
    const expectedNext = original.next();

    const restored = new SeededRandom('2026-09-03-morph');
    restored.restoreState(savedState);
    expect(restored.next()).toBe(expectedNext);
  });
});

describe('Alibi', () => {
  const puzzle: AlibiPuzzle = {
    id: 'test',
    index: 1,
    people: ['A', 'B'],
    locations: ['Hall', 'Yard'],
    times: ['Noon', 'One'],
    objects: ['Key', 'Book'],
    solution: {
      personToLocation: { A: 'Hall', B: 'Yard' },
      personToTime: { A: 'Noon', B: 'One' },
      personToObject: { A: 'Key', B: 'Book' },
    },
    clues: [],
    finalQuestion: 'Who had the key?',
    finalAnswerPerson: 'A',
  };

  const solvedGrid = (cols: string[], answers: Record<string, string>): GridState => ({
    rows: ['A', 'B'],
    cols,
    cells: Object.fromEntries(['A', 'B'].map(person => [
      person,
      Object.fromEntries(cols.map(value => [value, answers[person] === value ? 'confirmed' : 'ruled_out'])),
    ])),
  });

  it('requires complete, correct one-to-one grids', () => {
    const grids = {
      location: solvedGrid(puzzle.locations, puzzle.solution.personToLocation),
      time: solvedGrid(puzzle.times, puzzle.solution.personToTime),
      object: solvedGrid(puzzle.objects, puzzle.solution.personToObject),
    };
    expect(checkConsistency(puzzle, grids).isConsistent).toBe(true);
    expect(checkWinCondition(puzzle, grids)).toBe(true);

    grids.location.cells.A.Hall = 'ruled_out';
    grids.location.cells.A.Yard = 'confirmed';
    expect(checkWinCondition(puzzle, grids)).toBe(false);
  });

  it('rotates daily puzzles on Eastern time, not UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-04T02:00:00Z'));
    expect(getEasternDateString()).toBe('2026-09-03');
  });
});
