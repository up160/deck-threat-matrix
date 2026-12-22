import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { analyseDeck } from "../src/analysis/deckAnalyser";
import { bracketAdvisory, cardDataAge } from "../src/analysis/report";
import type { CardData } from "../src/analysis/model";
import { ScryfallClient } from "../src/services/scryfall";
import { BrowserStore, type DatedCard } from "../src/services/storage";

const DAY = 86400000;
const START = Date.parse("2026-12-01T12:00:00Z");
const card = (
  name: string,
  commander = "legal",
  game_changer = false,
): CardData => ({
  name,
  oracle_text: "",
  type_line: "Creature",
  cmc: 1,
  colors: [],
  color_identity: [],
  keywords: [],
  legalities: { commander },
  prices: {},
  card_faces: [],
  game_changer,
});
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status });
/** Scryfall as it is now: answers collection lookups for the given cards only. */
const scryfall = (...cards: CardData[]) =>
  vi.fn(async (url: string, init: RequestInit) => {
    if (!url.endsWith("/cards/collection")) return json({}, 404);
    const asked = (
      JSON.parse(init.body as string).identifiers as { name: string }[]
    ).map((i) => i.name);
    return json({ data: cards.filter((c) => asked.includes(c.name)) });
  });
const offline = () => vi.fn().mockRejectedValue(new Error("offline"));
let count = 0;
const setUp = (fetcher: unknown) => {
  const store = new BrowserStore(new IDBFactory(), "age" + count++);
  return { store, client: new ScryfallClient(store, fetcher as typeof fetch) };
};
let now = START;
beforeEach(() => {
  now = START;
  vi.spyOn(Date, "now").mockImplementation(() => now);
});
afterEach(() => vi.restoreAllMocks());

describe("cards cached more than 7 days ago", () => {
  it("picks up an unbanning and a new Game Changer flag", async () => {
    const fetcher = scryfall(card("Griselbrand", "legal", true));
    const { store, client } = setUp(fetcher);
    await store.cache("Griselbrand", card("Griselbrand", "banned"));
    const before = await analyseDeck({ text: "1 Griselbrand" }, client);
    expect(before.warnings).toContain(
      "Griselbrand: Commander legality is banned.",
    );
    expect(fetcher).not.toHaveBeenCalled();

    now = START + 8 * DAY;
    const after = await analyseDeck({ text: "1 Griselbrand" }, client);
    expect(after.cards[0].legalities.commander).toBe("legal");
    expect(after.warnings.join()).not.toContain("banned");
    expect(bracketAdvisory(after).game_changers).toEqual(["Griselbrand"]);
    expect(fetcher).toHaveBeenCalledTimes(1);

    await analyseDeck({ text: "1 Griselbrand" }, client);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("refreshes a card found through a misspelling by its real name", async () => {
    const fetcher = scryfall(card("Griselbrand"));
    const { store, client } = setUp(fetcher);
    await store.cache("Grislebrand", card("Griselbrand", "banned"));
    now = START + 8 * DAY;
    const deck = await analyseDeck({ text: "1 Grislebrand" }, client);
    expect(deck.cards[0].legalities.commander).toBe("legal");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("refreshes a recommended card looked up on its own", async () => {
    const fetcher = vi.fn(async () => json(card("Griselbrand")));
    const { store, client } = setUp(fetcher);
    await store.cache("Griselbrand", card("Griselbrand", "banned"));
    now = START + 8 * DAY;
    const [found] = await client.resolve("Griselbrand");
    expect(found?.legalities.commander).toBe("legal");
  });
});

describe("a card saved while the device clock was ahead", () => {
  const ahead = async (fetcher: unknown) => {
    const { store, client } = setUp(fetcher);
    now = Date.parse("2030-01-01T12:00:00Z");
    await store.cache("Griselbrand", card("Griselbrand", "banned"));
    now = START;
    return analyseDeck({ text: "1 Griselbrand" }, client);
  };
  it("is looked up again", async () => {
    const deck = await ahead(scryfall(card("Griselbrand")));
    expect(deck.cards[0].legalities.commander).toBe("legal");
  });
  it("is not given an age when it can't be", async () => {
    const deck = await ahead(offline());
    expect(
      cardDataAge({
        opponent: deck,
        mine: deck,
        generated: new Date(now).toISOString(),
      }),
    ).toBe(
      "Some card data has no reliable date. It could not be refreshed from Scryfall, so legality and Game Changer flags may be out of date.",
    );
  });
});

describe("when the new lookup fails", () => {
  for (const [name, fetcher] of [
    ["offline", offline],
    ["rate limited", () => vi.fn(async () => json({}, 429))],
    ["refused", () => vi.fn(async () => json({}, 403))],
    ["unreadable", () => vi.fn(async () => new Response("<html>"))],
  ] as const)
    it(`uses the cached cards after one request (${name})`, async () => {
      const fetch = fetcher();
      const { store, client } = setUp(fetch);
      await store.cache("Griselbrand", card("Griselbrand", "banned"));
      await store.cache("Sol Ring", card("Sol Ring"));
      now = START + 8 * DAY;
      const deck = await analyseDeck(
        { text: "1 Griselbrand\n1 Sol Ring" },
        client,
      );
      expect(deck.cards.map((c) => c.name)).toEqual([
        "Griselbrand",
        "Sol Ring",
      ]);
      expect(deck.unmatched).toEqual([]);
      expect((await client.resolve("Sol Ring"))[0]?.name).toBe("Sol Ring");
      expect(fetch).toHaveBeenCalledTimes(1);
    });
  it("still reports a card that was never cached as unavailable", async () => {
    const { store, client } = setUp(offline());
    await store.cache("Sol Ring", card("Sol Ring"));
    now = START + 8 * DAY;
    const deck = await analyseDeck(
      { text: "1 Sol Ring\n1 Griselbrand" },
      client,
    );
    expect(deck.cards.map((c) => c.name)).toEqual(["Sol Ring"]);
    expect(deck.unmatched).toEqual([
      { input: "Griselbrand", quantity: 1, reason: "service unavailable" },
    ]);
  });
  it("keeps a cached card that Scryfall no longer finds", async () => {
    const { store, client } = setUp(scryfall());
    await store.cache("Sol Ring", card("Sol Ring"));
    now = START + 8 * DAY;
    const deck = await analyseDeck({ text: "1 Sol Ring" }, client);
    expect(deck.cards.map((c) => c.name)).toEqual(["Sol Ring"]);
    expect((await store.cached("Sol Ring")).card?.name).toBe("Sol Ring");
  });
  it("doesn't ask again for a week for a card Scryfall no longer finds", async () => {
    const fetcher = scryfall();
    const { store, client } = setUp(fetcher);
    await store.cache("Sol Ring", card("Sol Ring"));
    now = START + 8 * DAY;
    await analyseDeck({ text: "1 Sol Ring" }, client);
    const asked = fetcher.mock.calls.length;
    now += 6 * DAY;
    const deck = await analyseDeck({ text: "1 Sol Ring" }, client);
    expect(fetcher).toHaveBeenCalledTimes(asked);
    // Its data is still as old as it was.
    expect((deck.cards[0] as DatedCard).captured).toBe(START);
    now += 2 * DAY;
    await analyseDeck({ text: "1 Sol Ring" }, client);
    expect(fetcher.mock.calls.length).toBeGreaterThan(asked);
  });
  it("never swaps a cached card for a similar name", async () => {
    const fetcher = vi.fn(async (url: string) =>
      url.includes("fuzzy=")
        ? json(card("Soul Ring"))
        : url.endsWith("/cards/collection")
          ? json({ data: [] })
          : json({}, 404),
    );
    const { store, client } = setUp(fetcher);
    await store.cache("Sol Ring", card("Sol Ring"));
    now = START + 8 * DAY;
    const deck = await analyseDeck({ text: "1 Sol Ring" }, client);
    expect(deck.cards.map((c) => c.name)).toEqual(["Sol Ring"]);
    expect((await store.cached("Sol Ring")).card?.name).toBe("Sol Ring");
  });
  it("uses the cached card when looking it up on its own fails", async () => {
    const { store, client } = setUp(offline());
    await store.cache("Sol Ring", card("Sol Ring"));
    now = START + 8 * DAY;
    expect((await client.resolve("Sol Ring"))[0]?.name).toBe("Sol Ring");
  });
  it("fails a batch that holds a name with no cached card", async () => {
    const { store, client } = setUp(offline());
    await store.cache("Sol Ring", card("Sol Ring"));
    now = START + 8 * DAY;
    await expect(client.prefetch(["Sol Ring", "Griselbrand"])).rejects.toThrow(
      "could not be reached",
    );
  });
  for (const [name, hang] of [
    [
      "before answering",
      (signal: AbortSignal) =>
        new Promise<Response>((_, no) =>
          signal.addEventListener("abort", () => no(new Error("aborted"))),
        ),
    ],
    [
      "halfway through the answer",
      async (signal: AbortSignal) =>
        new Response(
          new ReadableStream({
            start: (c) =>
              signal.addEventListener("abort", () =>
                c.error(new Error("aborted")),
              ),
          }),
        ),
    ],
  ] as const)
    it(`gives up within 8 seconds on a connection that hangs ${name}`, async () => {
      const { store, client } = setUp((_: string, init: RequestInit) =>
        hang(init.signal!),
      );
      await store.cache("Sol Ring", card("Sol Ring"));
      now = START + 8 * DAY;
      const real = globalThis.setTimeout;
      const waits: number[] = [];
      vi.spyOn(globalThis, "setTimeout").mockImplementation(((
        run: () => void,
        ms = 0,
      ) => {
        waits.push(ms);
        return real(run, ms / 1000);
      }) as never);
      const deck = await analyseDeck({ text: "1 Sol Ring" }, client);
      expect(deck.cards.map((c) => c.name)).toEqual(["Sol Ring"]);
      expect(Math.max(...waits)).toBe(8000);
    });
  it("tries again once a few minutes have passed", async () => {
    const fetcher = offline();
    const { store, client } = setUp(fetcher);
    await store.cache("Griselbrand", card("Griselbrand", "banned"));
    now = START + 8 * DAY;
    await analyseDeck({ text: "1 Griselbrand" }, client);
    fetcher.mockImplementation(scryfall(card("Griselbrand")));
    now += 6 * 60000;
    const deck = await analyseDeck({ text: "1 Griselbrand" }, client);
    expect(deck.cards[0].legalities.commander).toBe("legal");
  });
});

describe("the age line in the report", () => {
  const reportOn = async (daysLater: number) => {
    const { store, client } = setUp(offline());
    await store.cache("Sol Ring", card("Sol Ring"));
    now = START + 2 * DAY;
    await store.cache("Griselbrand", card("Griselbrand"));
    now = START + daysLater * DAY;
    const opponent = await analyseDeck({ text: "1 Sol Ring" }, client);
    const mine = await analyseDeck({ text: "1 Griselbrand" }, client);
    return cardDataAge({
      opponent,
      mine,
      generated: new Date(now).toISOString(),
    });
  };
  it("dates the oldest card across both decks", async () => {
    expect(await reportOn(3)).toBe(
      "Oldest card data: 1 December 2026 (3 days old).",
    );
  });
  it("says so when old data could not be refreshed", async () => {
    expect(await reportOn(20)).toBe(
      "Oldest card data: 1 December 2026 (20 days old). It could not be refreshed from Scryfall, so legality and Game Changer flags may be out of date.",
    );
  });
  it("says nothing about age when no card was resolved", () => {
    const empty = { cards: [] } as never;
    expect(
      cardDataAge({ opponent: empty, mine: empty, generated: "test" }),
    ).toBe("No card data was found for these decks.");
  });
});
