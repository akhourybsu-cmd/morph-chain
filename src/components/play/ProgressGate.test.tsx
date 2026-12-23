import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { ProgressGate } from "./ProgressGate";

function render(path: string, restoring: boolean) {
  return renderToStaticMarkup(<MemoryRouter initialEntries={[path]}>
    <ProgressGate restoring={restoring}><main>Page ready</main></ProgressGate>
  </MemoryRouter>);
}

describe("Progress restoration and first paint", () => {
  it("shows the homepage without waiting for account progress", () => {
    expect(render("/", true)).toContain("Page ready");
    expect(render("/", true)).not.toContain("Restoring your games");
  });

  it.each(["/chain", "/grid"])("keeps %s protected until saved progress is restored", path => {
    expect(render(path, true)).toContain("Restoring your games");
    expect(render(path, true)).not.toContain("Page ready");
    expect(render(path, false)).toContain("Page ready");
  });
});