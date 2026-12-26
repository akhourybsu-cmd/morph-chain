// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { isAdmin } from "@/lib/admin";
import PreferencesPanel from "./PreferencesPanel";

vi.mock("@/lib/admin", () => ({ isAdmin: vi.fn() }));

const values = { sound: true, dark: false, cues: false, reduce: false };

function renderPanel(playerId?: string) {
  return render(<MemoryRouter>
    <PreferencesPanel values={values} toggle={() => {}} volume={70} onVolume={() => {}} close={() => {}} playerId={playerId} />
  </MemoryRouter>);
}

describe("Settings admin access", () => {
  beforeAll(() => {
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      value: function (this: HTMLDialogElement) { this.setAttribute("open", ""); }, configurable: true,
    });
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      value: function (this: HTMLDialogElement) { this.removeAttribute("open"); }, configurable: true,
    });
    Object.defineProperty(window, "matchMedia", {
      value: vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
      configurable: true,
    });
  });

  beforeEach(() => vi.mocked(isAdmin).mockReset());
  afterEach(() => cleanup());

  it("shows the Admin console button for an admin account", async () => {
    vi.mocked(isAdmin).mockResolvedValue(true);
    renderPanel("admin-id");
    const link = await screen.findByRole("link", { name: "Admin console" });
    expect(link.getAttribute("href")).toBe("/admin");
    expect(isAdmin).toHaveBeenCalledWith("admin-id");
  });

  it("keeps the Admin console button hidden for a non-admin account", async () => {
    vi.mocked(isAdmin).mockResolvedValue(false);
    renderPanel("player-id");
    await waitFor(() => expect(isAdmin).toHaveBeenCalledWith("player-id"));
    expect(screen.queryByRole("link", { name: "Admin console" })).toBeNull();
  });
});
