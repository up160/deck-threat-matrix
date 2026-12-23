import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { analyseDeck } from "../src/analysis/deckAnalyser";
import type { CardData, CardStore } from "../src/analysis/model";
import { ScryfallClient } from "../src/services/scryfall";

const store = (): CardStore => {
  const cards = new Map<string, CardData | null>();
  return {
    cached: async (name) => ({
      hit: cards.has(name),
      card: cards.get(name) ?? null,
    }),
    cache: async (name, card) => void cards.set(name, card),
  };
};
const json = (data: unknown, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers });
/** A list of made-up cards: more than one batch of 75. */
const list = (prefix: string, size = 100) =>
  Array.from({ length: size }, (_, i) => `1 ${prefix} ${i}`).join("\n");

type Request = { path: string; start: number; end: number };
/** Fake Scryfall that takes `delay` ms and records when each request ran. */
function scryfall(
  delay = 0,
  answer: (path: string, count: number) => Response | undefined = () =>
    undefined,
) {
  const log: Request[] = [];
  const fetcher = async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    const entry = { path, start: Date.now(), end: Infinity };
    log.push(entry);
    const count = log.length;
    await new Promise((resolve) => setTimeout(resolve, delay));
    entry.end = Date.now();
    const special = answer(path, count);
    if (special) return special;
    if (path === "/cards/autocomplete") return json({ data: [] });
    if (path !== "/cards/collection") return json({}, 404);
    return json({
      data: JSON.parse(init.body as string).identifiers.map(
        (i: { name: string }) => ({ name: i.name, type_line: "Creature" }),
      ),
    });
  };
  return { log, client: new ScryfallClient(store(), fetcher as typeof fetch) };
}
function expectPaced(log: Request[], gap: number) {
  for (let i = 1; i < log.length; i++) {
    expect(log[i].start - log[i - 1].start).toBeGreaterThanOrEqual(gap);
    expect(log[i].start).toBeGreaterThanOrEqual(log[i - 1].end);
  }
}
async function settle<T>(work: Promise<T>): Promise<T> {
  work.catch(() => undefined);
  await vi.runAllTimersAsync();
  return work;
}
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("starts collection requests 500 ms apart across a two-deck analysis", async () => {
  const { log, client } = scryfall();
  const decks = await settle(
    (async () => [
      await analyseDeck({ text: list("Mine") }, client),
      await analyseDeck({ text: list("Theirs") }, client),
    ])(),
  );
  expect(decks.map((d) => d.resolved)).toEqual([100, 100]);
  expect(log.map((r) => r.path)).toEqual(Array(4).fill("/cards/collection"));
  expectPaced(log, 500);
  // The wait is no longer than it has to be.
  expect(log[3].start - log[0].start).toBe(1500);
});
it("never overlaps analyses run at the same time, even on a slow connection", async () => {
  const { log, client } = scryfall(1200);
  await settle(
    Promise.all([
      analyseDeck({ text: list("Mine") }, client),
      analyseDeck({ text: list("Theirs") }, client),
    ]),
  );
  expect(log).toHaveLength(4);
  expectPaced(log, 500);
});
it("waits for a whole answer, not just its headers", async () => {
  let finished = 0;
  const { log, client } = scryfall(0, (_, count) =>
    count > 1
      ? undefined
      : new Response(
          new ReadableStream({
            start: (c) =>
              void setTimeout(() => {
                finished = Date.now();
                c.enqueue(new TextEncoder().encode('{"data":[]}'));
                c.close();
              }, 3000),
          }),
        ),
  );
  await settle(
    Promise.all([client.prefetch(["Card A"]), client.prefetch(["Card B"])]),
  );
  expect(log).toHaveLength(2);
  expect(finished).toBeGreaterThan(0);
  expect(log[1].start).toBeGreaterThanOrEqual(finished);
});
it("keeps retries 500 ms apart from other requests", async () => {
  const { log, client } = scryfall(0, (_, count) =>
    count === 1 || count === 3 ? json({}, 503) : undefined,
  );
  await settle(
    Promise.all([client.prefetch(["Card A"]), client.prefetch(["Card B"])]),
  );
  expect(log.length).toBeGreaterThanOrEqual(4);
  expectPaced(log, 500);
});
it("holds single-card lookups to 500 ms and name suggestions to 100 ms", async () => {
  const single = scryfall();
  await settle(single.client.resolve("Card A"));
  expect(single.log.map((r) => r.path)).toEqual([
    "/cards/named",
    "/cards/named",
  ]);
  expect(single.log[1].start - single.log[0].start).toBe(500);

  const names = scryfall();
  await settle(names.client.suggest("Some Made Up"));
  expect(names.log).toHaveLength(3);
  expect(names.log[1].start - names.log[0].start).toBe(100);
  expect(names.log[2].start - names.log[1].start).toBe(100);
});
it("sends nothing for the whole wait after 'too many requests', and says how long is left", async () => {
  const { log, client } = scryfall(0, (_, count) =>
    count === 1 ? json({}, 429, { "Retry-After": "45" }) : undefined,
  );
  // The second lookup was already waiting its turn when the refusal came.
  const [first, second] = await settle(
    Promise.allSettled([
      client.prefetch(["Card A"]),
      client.prefetch(["Card B"]),
    ]),
  );
  expect(String((first as PromiseRejectedResult).reason)).toContain(
    "Wait at least 45 seconds",
  );
  expect(String((second as PromiseRejectedResult).reason)).toContain(
    "Try again in 45 seconds",
  );
  vi.setSystemTime(log[0].start + 44_000);
  const deck = await settle(analyseDeck({ text: "1 Card A" }, client));
  expect(deck.warnings.join()).toContain("Try again in 1 second;");
  await expect(settle(client.suggest("Card"))).rejects.toThrow("cooldown");
  expect(log).toHaveLength(1);

  vi.setSystemTime(log[0].start + 45_001);
  await settle(client.prefetch(["Card A"]));
  expect(log).toHaveLength(2);
});
it("answers from the cache at once while another lookup waits", async () => {
  const { log, client } = scryfall(5000);
  await client.store.cache("Card A", {
    name: "Card A",
    card_faces: [],
  } as unknown as CardData);
  const waiting = client.prefetch(["Card B"]);
  // No timer runs here, so any wait or request would hang this.
  await client.prefetch(["Card A"]);
  expect((await client.resolve("Card A"))[0]?.name).toBe("Card A");
  await settle(waiting);
  expect(log).toHaveLength(1);
});
