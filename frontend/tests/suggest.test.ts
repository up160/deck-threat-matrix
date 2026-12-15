import { describe, expect, it, vi } from "vitest";
import { ScryfallClient } from "../src/services/scryfall";
import { fixCardName } from "../src/fixCardName";
import type { CardStore } from "../src/analysis/model";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status });
const client = (fetcher: typeof fetch) =>
  new ScryfallClient({} as CardStore, fetcher);

describe("ScryfallClient.suggest", () => {
  it("returns up to five autocomplete names", async () => {
    const fetcher = vi.fn(async () =>
      json({ data: ["A", "B", "C", "D", "E", "F"] }),
    );
    expect(await client(fetcher as never).suggest("Rhystic Stud")).toEqual([
      "A",
      "B",
      "C",
      "D",
      "E",
    ]);
    const [url, init] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(
      "https://api.scryfall.com/cards/autocomplete?q=Rhystic+Stud",
    );
    expect(init.credentials).toBe("omit");
  });
  it("retries with a shorter prefix when nothing matches", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json({ data: [] }))
      .mockResolvedValueOnce(json({ data: ["Rhystic Study"] }));
    expect(await client(fetcher as never).suggest("Rhystic Stdy")).toEqual([
      "Rhystic Study",
    ]);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("drops trailing words when the full name finds nothing", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json({ data: [] }))
      .mockResolvedValueOnce(json({ data: ["Demonic Tutor"] }));
    expect(
      await client(fetcher as never).suggest("Demonic Tutor Vampiric"),
    ).toEqual(["Demonic Tutor"]);
    const [url] = fetcher.mock.calls[1] as unknown as [string];
    expect(url).toBe(
      "https://api.scryfall.com/cards/autocomplete?q=Demonic+Tutor",
    );
  });
  it("returns nothing for a one-letter name without a request", async () => {
    const fetcher = vi.fn();
    expect(await client(fetcher as never).suggest("a")).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("fixCardName", () => {
  it("keeps quantity and set code", () => {
    expect(
      fixCardName(
        "1 Sol Ring\n2x rhystic stud (CMR) 12\n1 Island",
        "Rhystic Stud",
        "Rhystic Study",
      ),
    ).toBe("1 Sol Ring\n2x Rhystic Study (CMR) 12\n1 Island");
  });
  it("leaves the text alone when nothing matches", () => {
    expect(fixCardName("1 Sol Ring", "Nope", "Yes")).toBe("1 Sol Ring");
  });
  it("only replaces whole-name lines", () => {
    expect(fixCardName("1 Sol Ringer\n1 Sol Ring", "Sol Ring", "X")).toBe(
      "1 Sol Ringer\n1 X",
    );
  });
});

import { fixCommanderField } from "../src/fixCardName";

describe("fixCommanderField", () => {
  it("replaces the matching name, ignoring case", () => {
    expect(
      fixCommanderField(
        "kenrith the returned",
        "Kenrith The Returned",
        "Kenrith, the Returned King",
      ),
    ).toBe("Kenrith, the Returned King");
  });
  it("replaces one partner and keeps the other", () => {
    expect(
      fixCommanderField(
        "Tymna the Weaver; Thrasios Triton",
        "Thrasios Triton",
        "Thrasios, Triton Hero",
      ),
    ).toBe("Tymna the Weaver; Thrasios, Triton Hero");
  });
  it("leaves the field untouched when nothing matches", () => {
    expect(fixCommanderField("Atraxa;  Sol", "Zzz", "Yyy")).toBe(
      "Atraxa;  Sol",
    );
    expect(fixCommanderField("", "Zzz", "Yyy")).toBe("");
  });
});
