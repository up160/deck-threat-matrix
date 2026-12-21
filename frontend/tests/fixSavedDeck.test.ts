import "fake-indexeddb/auto";
import { beforeEach, expect, it } from "vitest";
import { api } from "../src/services/application";
import { BrowserStore } from "../src/services/storage";
import type { Deck } from "../src/types";
const elsewhere = new BrowserStore();
const deck: Deck = {
  id: 1,
  name: "Atraxa counters",
  text: "1 Sol Rnig\n1 Forest",
  commander: "Atraxa, Praetors' Voice",
  owner: "",
  notes: "",
  bracket: "B2",
  include_in_comparisons: true,
  updated: "2026-01-02T00:00:00Z",
};
const fix = (from: string, to: string) =>
  api<{ deck: Deck; fixed: boolean }>(
    "/decks/1/card-name",
    { seen: deck, from, to },
    "PUT",
  );
beforeEach(() => elsewhere.replace([deck]));

it("fixes a name in the saved deck a library report is about", async () => {
  const result = await fix("Sol Rnig", "Sol Ring");
  expect(result.fixed).toBe(true);
  const [stored] = await elsewhere.decks();
  expect(stored).toEqual(result.deck);
  expect(stored).toEqual({
    ...deck,
    text: "1 Sol Ring\n1 Forest",
    updated: expect.any(String),
  });
  expect(stored.updated).not.toBe(deck.updated);
});
it("applies the fix to the list as it is stored now", async () => {
  await elsewhere.save({ ...deck, text: deck.text + "\n1 Island" });
  await fix("Sol Rnig", "Sol Ring");
  expect((await elsewhere.decks())[0].text).toBe(
    "1 Sol Ring\n1 Forest\n1 Island",
  );
});
it("says so, and writes nothing, when the name isn't there", async () => {
  const before = (await elsewhere.state()).revision;
  expect((await fix("Nope", "Yes")).fixed).toBe(false);
  expect(await elsewhere.decks()).toEqual([deck]);
  expect((await elsewhere.state()).revision).toBe(before);
});
it("leaves a different deck that has taken the id alone", async () => {
  const other = { ...deck, name: "Krenko goblins", text: "1 Sol Rnig" };
  await elsewhere.replace([other]);
  await expect(fix("Sol Rnig", "Sol Ring")).rejects.toThrow("replaced by");
  expect(await elsewhere.decks()).toEqual([other]);
});
