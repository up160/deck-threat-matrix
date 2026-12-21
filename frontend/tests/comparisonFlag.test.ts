import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { api } from "../src/services/application";
import { BrowserStore } from "../src/services/storage";
import type { Deck } from "../src/types";
/** Another tab, or the library import: a second connection to the same data. */
const elsewhere = new BrowserStore();
const deck = (over: Partial<Deck> = {}): Deck => ({
  name: "Atraxa counters",
  text: "1 Sol Ring",
  commander: "Atraxa, Praetors' Voice",
  owner: "Sam",
  notes: "Keep",
  bracket: "B2",
  include_in_comparisons: true,
  ...over,
});
const krenko = deck({ id: 1, name: "Krenko goblins", text: "1 Forest" });
/** Presses Leave out, Include or Undo on the deck as the page last saw it. */
const setFlag = (seen: Deck, include: boolean) =>
  api<Deck>(`/decks/${seen.id}/comparison`, { include, seen }, "PUT");
const stored = () => elsewhere.decks();
let shown: Deck;
beforeEach(async () => {
  await elsewhere.replace([deck({ id: 1, updated: "2026-01-02T00:00:00Z" })]);
  [shown] = await stored();
});

describe("Leave out, Include and Undo", () => {
  it("change the flag and nothing else, so Undo restores the exact record", async () => {
    const left = await setFlag(shown, false);
    expect(await stored()).toEqual([
      { ...shown, include_in_comparisons: false },
    ]);
    await setFlag(left, true);
    expect(await stored()).toEqual([shown]);
  });
  it("leave an imported deck that reuses the id unchanged", async () => {
    const left = await setFlag(shown, false);
    const imported = { ...krenko, include_in_comparisons: false };
    await elsewhere.replace([imported]);
    await expect(setFlag(left, true)).rejects.toThrow(
      "“Atraxa counters” has been replaced by “Krenko goblins”",
    );
    expect(await stored()).toEqual([imported]);
  });
  it("keep a list, commander and notes that changed after the page loaded", async () => {
    const newer = {
      text: "1 Sol Ring\n1 Arcane Signet",
      commander: "Atraxa, Grand Unifier",
      notes: "Newer",
    };
    await elsewhere.save({ ...shown, ...newer });
    const left = await setFlag(shown, false);
    expect(left).toMatchObject({ ...newer, include_in_comparisons: false });
    await elsewhere.save({ ...left, text: "2 Forest" });
    await setFlag(left, true);
    expect((await stored())[0]).toMatchObject({
      ...newer,
      text: "2 Forest",
      include_in_comparisons: true,
    });
  });
  it("still work on a deck renamed since the page loaded", async () => {
    await elsewhere.save({ ...shown, name: "Atraxa infect" });
    await setFlag(shown, false);
    expect((await stored())[0]).toMatchObject({
      name: "Atraxa infect",
      include_in_comparisons: false,
    });
  });
  it("do not bring back a deck deleted since", async () => {
    const left = await setFlag(shown, false);
    await elsewhere.delete(1);
    await expect(setFlag(left, true)).rejects.toThrow(
      "“Atraxa counters” is no longer in your library",
    );
    expect(await stored()).toEqual([]);
  });
  it("count as a library change only when the flag changes", async () => {
    const before = (await elsewhere.state()).revision;
    await setFlag(shown, true);
    expect((await elsewhere.state()).revision).toBe(before);
    await setFlag(shown, false);
    expect((await elsewhere.state()).revision).toBe(before + 1);
  });
});
