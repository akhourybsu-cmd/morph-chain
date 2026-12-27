// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { Header } from "@/components/play/Header";
import { setEffectsEnabled } from "@/lib/gameAudio";
import { stickerBook } from "@/lib/kids/save";
import GameSelector from "./GameSelector";
import Kids from "./Kids";

const day = "2026-12-26";
const play = (date = day) => render(<Kids day={date} sound={false} volume={70} />);
const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const current = () => screen.getByRole("img", { name: /Change letter/ }).getAttribute("aria-label");

describe("Kids switch", () => {
  it.each(["/", "/kids", "/chain", "/grid"])("keeps the Kids switch out of regular game headers on %s", (path) => {
    const noop = () => undefined;
    render(
      <MemoryRouter initialEntries={[path]}>
        <Header
          onAccount={noop}
          onStats={noop}
          onSound={noop}
          onDark={noop}
          onSettings={noop}
          dark={false}
          sound
          signedIn
          waiting={false}
        />
        {path === "/" && <GameSelector day={day} number={1} sound help={noop} />}
      </MemoryRouter>,
    );
    const kids = path === "/kids";
    const toggle = screen.queryByRole("switch", { name: "Kids mode" });
    if (path === "/" || kids) {
      expect(toggle?.getAttribute("aria-checked")).toBe(String(kids));
      expect(toggle?.closest("header") !== null).toBe(kids);
      if (!kids) expect(toggle?.closest("nav")).toBe(screen.getByRole("navigation", { name: "Explore Morph Games" }));
    } else expect(toggle).toBeNull();
    for (const name of ["Your account", "Stats and achievements", "Settings"]) {
      expect(!!screen.queryByRole("button", { name })).toBe(!kids);
    }
  });
  afterEach(cleanup);
});

describe("Early reader play", () => {
  beforeEach(() => {
    localStorage.clear();
    setEffectsEnabled(false);
  });
  afterEach(cleanup);

  it("lets a child try again, get a hint, resume and earn a sticker once", () => {
    play();
    expect(current()).toMatch(/^CAT/);
    tap("E");
    expect(screen.getByText("Try another letter!")).toBeTruthy();
    expect(current()).toMatch(/^CAT/);
    tap("Hint");
    expect(screen.getByText("Tap H to make HAT.")).toBeTruthy();
    tap("H");
    cleanup();
    play();
    expect(current()).toMatch(/^HAT/);
    fireEvent.keyDown(window, { key: "o" });
    tap("D");
    tap("G");
    expect(screen.getByText("You made DOG!")).toBeTruthy();
    expect(screen.getByText("1/60")).toBeTruthy();
    expect(screen.getByText("New sticker in your book!")).toBeTruthy();
    tap("Play again");
    for (const letter of "HODG") tap(letter);
    expect(screen.getByText("1/60")).toBeTruthy();
    expect(screen.queryByText("New sticker in your book!")).toBeNull();
    tap("Try Free play");
    expect(screen.getByRole("button", { name: "Free play" }).getAttribute("aria-pressed")).toBe("true");
    for (const letter of "ACR") tap(letter);
    expect(screen.getByText("Great practice!")).toBeTruthy();
    expect(stickerBook()).toEqual(["DOG"]);
    tap("Today");
    expect(screen.getByText("You made DOG!")).toBeTruthy();
  });

  it("keeps Free play and replays out of the book, including across reloads", () => {
    play();
    tap("Free play");
    for (const letter of "ACR") tap(letter);
    expect(screen.getByText("Solve today’s puzzle for a sticker!")).toBeTruthy();
    expect(screen.getByText("0/60")).toBeTruthy();
    tap("Play again");
    for (const letter of "ACR") tap(letter);
    cleanup();
    play();
    expect(screen.getByText("You made CAR!")).toBeTruthy();
    expect(screen.getByText("0/60")).toBeTruthy();
    tap("Next puzzle");
    for (const letter of "OTPN") tap(letter);
    expect(screen.getByText("You made PAN!")).toBeTruthy();
    expect(stickerBook()).toEqual([]);
    tap("Today");
    for (const letter of "HODG") tap(letter);
    expect(stickerBook()).toEqual(["DOG"]);
  });

  it("shows the winning sticker and pages through the whole book without leaving the game", () => {
    play();
    for (const letter of "HODG") tap(letter);
    cleanup();
    play("2026-12-27");
    for (const letter of "ORC") tap(letter);
    expect(screen.getByText("You made CAR!")).toBeTruthy();
    const dialog = document.querySelector("dialog")!;
    dialog.showModal = () => dialog.setAttribute("open", "");
    dialog.close = () => dialog.removeAttribute("open");
    tap("Stickers 2/60");
    expect(screen.getByRole("list", { name: "On the go" }).textContent).toContain("CAR");
    expect(screen.getAllByRole("listitem")).toHaveLength(12);
    expect(screen.getByText("Earn stickers by solving daily puzzles.")).toBeTruthy();
    tap("Previous sticker page");
    expect(screen.getByRole("list", { name: "Animal pals" }).textContent).toContain("DOG");
    tap("Previous sticker page");
    expect(screen.getByText("Page 5 of 5 · 0/12 found")).toBeTruthy();
    tap("Next sticker page");
    expect(screen.getByText("Page 1 of 5 · 1/12 found")).toBeTruthy();
    tap("Close stickers");
    expect(screen.getByText("You made CAR!")).toBeTruthy();
  });

  it("gives a clue after both misses and keeps free play separate from today", () => {
    play();
    tap("M");
    tap("E");
    expect(screen.getByText("Tap H to make HAT.")).toBeTruthy();
    tap("H");
    tap("Free play");
    tap("New puzzle");
    const saved = current();
    cleanup();
    play();
    expect(current()).toBe(saved);
    tap("Today");
    expect(current()).toMatch(/^HAT/);
  });
});
