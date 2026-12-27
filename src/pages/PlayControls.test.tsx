// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setEffectsEnabled } from "@/lib/gameAudio";
import { installDictionary } from "@/lib/grid/dictionary";
import { loadGameState } from "@/lib/storage";
import ChainPage from "./Index";
import GridPage from "./MorphGrid";

const props = { day: "2025-10-06", number: 1, sound: false, help: () => undefined };

describe("Daily play controls", () => {
  beforeEach(() => {
    localStorage.clear();
    setEffectsEnabled(false);
  });
  afterEach(cleanup);

  it("cancels edits before undoing a word and restores a used clue after reload", () => {
    const play = () => render(<MemoryRouter><ChainPage {...props} /></MemoryRouter>);
    const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    play();
    tap("Nudge 3");
    tap("Reveal");
    for (const key of ["C", "O", "R", "D", "Enter", "C", "A"]) fireEvent.keyDown(window, { key });
    tap("Cancel");
    expect(loadGameState(4)?.moves).toHaveLength(1);
    expect(screen.getByLabelText("Current word CORD")).toBeTruthy();
    fireEvent.keyDown(window, { key: "z", ctrlKey: true, repeat: true });
    expect(loadGameState(4)?.moves).toHaveLength(1);
    fireEvent.keyDown(window, { key: "z", metaKey: true });
    expect(loadGameState(4)).toMatchObject({ moves: [], hintsUsed: 1, revealsUsed: 1, modeLocked: true });
    cleanup();
    play();
    expect(screen.getByLabelText("Current word COLD")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Shown" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Undo" }).hasAttribute("disabled")).toBe(true);
  });

  it("continues a swipe from the last tile, lets Enter submit, and still removes a tapped tip", () => {
    installDictionary(readFileSync("public/dict/twl06.txt", "utf8"));
    render(<MemoryRouter><GridPage {...props} /></MemoryRouter>);
    const grid = screen.getByRole("group", { name: "Letter grid" });
    grid.getBoundingClientRect = () => new DOMRect(0, 0, 500, 500);
    grid.setPointerCapture = vi.fn();
    const picked = () => grid.querySelectorAll('[aria-pressed="true"]').length;
    const point = (type: string, col: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: col * 100 + 50, clientY: 50 });
      Object.defineProperties(event, { pointerId: { value: 1 }, isPrimary: { value: true } });
      fireEvent(grid, event);
    };
    const swipe = (from: number, to: number) => {
      point("pointerdown", from);
      point("pointermove", to);
      point("pointerup", to);
    };
    swipe(0, 1);
    expect(document.activeElement).toBe(grid);
    fireEvent.keyDown(grid, { key: "Enter" });
    expect(screen.getByText("Connect at least 4 letters.")).toBeTruthy();
    expect(picked()).toBe(2);
    swipe(1, 4);
    expect(picked()).toBe(5);
    swipe(4, 3);
    expect(picked()).toBe(4);
    swipe(3, 3);
    expect(picked()).toBe(3);
  });
});
