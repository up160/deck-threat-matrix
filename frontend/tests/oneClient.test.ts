import { afterEach, expect, it, vi } from "vitest";
import { IDBFactory } from "fake-indexeddb";
afterEach(() => vi.unstubAllGlobals());

it("shares one cooldown between analyses and name suggestions", async () => {
  const fetcher = vi.fn(async () => new Response("{}", { status: 429 }));
  vi.stubGlobal("fetch", fetcher);
  vi.stubGlobal("indexedDB", new IDBFactory());
  // Joins the page's side to the real worker code.
  let page: { onmessage?: (event: unknown) => void } = {};
  vi.stubGlobal(
    "Worker",
    class {
      onmessage?: (event: unknown) => void;
      constructor() {
        page = this;
      }
      postMessage(data: unknown) {
        void globalThis.onmessage!({ data } as MessageEvent);
      }
    },
  );
  vi.stubGlobal("onmessage", undefined);
  vi.stubGlobal("postMessage", (data: unknown) => page.onmessage!({ data }));
  await import("../src/services/analysisWorker");
  const { api } = await import("../src/services/application");

  const report = await api<{ opponent: { warnings: string[] } }>("/analyse", {
    opponent: { name: "", commander: "", text: "1 Made Up Card" },
    mine: { name: "", commander: "", text: "1 Another Card" },
    environment: "B2",
    profile: "",
  });
  expect(report.opponent.warnings.join()).toContain("Wait at least 60 seconds");
  await expect(api("/suggest", { name: "Made Up Card" })).rejects.toThrow(
    /Try again in \d+ seconds/,
  );
  expect(fetcher).toHaveBeenCalledTimes(1);
});
