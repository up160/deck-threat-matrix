import { it, expect } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { BrowserStore } from "../src/services/storage";
import { makeBackup } from "../src/services/backup";
import { draftHasContent, parseDraft, reconcileDraft } from "../src/draft";
import type { Deck } from "../src/types";
const blank: Deck = {
  name: "",
  text: "",
  commander: "",
  owner: "",
  notes: "",
  bracket: "B2",
  include_in_comparisons: false,
};
const savedDeck: Deck = {
  ...blank,
  id: 4,
  name: "Answers",
  text: "1 Swords to Plowshares",
  commander: "Kenrith, the Returned King",
  updated: "2026-12-14T10:00:00.000Z",
};
const draft = {
  opponent: { ...blank, text: "1 Sol Ring\n1 Mana Crypt" },
  mine: savedDeck,
  environment: "B3" as const,
  profile: "Opponent",
};
it("keeps the draft across connections without touching library revisions or backups", async () => {
  const factory = new IDBFactory(),
    first = new BrowserStore(factory, "draft"),
    second = new BrowserStore(factory, "draft");
  await first.save({ ...savedDeck, id: undefined });
  await first.saveDraft(draft);
  expect(parseDraft(await second.draft())).toEqual(draft);
  expect((await second.state()).revision).toBe(1);
  const snapshot = await second.snapshot();
  expect(JSON.stringify(makeBackup(snapshot.decks))).not.toContain(
    "Mana Crypt",
  );
  await second.replace([]);
  expect(parseDraft(await first.draft())).toEqual(draft);
});
it("starts with no draft and discards unreadable ones", async () => {
  const store = new BrowserStore(new IDBFactory(), "empty");
  expect(parseDraft(await store.draft())).toBeNull();
  expect(parseDraft("text")).toBeNull();
  expect(parseDraft({ ...draft, mine: { ...blank, text: 5 } })).toBeNull();
  expect(
    parseDraft({ ...draft, opponent: { ...blank, notes: "x".repeat(10001) } }),
  ).toBeNull();
});
it("falls back to safe settings and drops invalid identifiers", () => {
  const parsed = parseDraft({
    ...draft,
    environment: "B5",
    profile: "Somebody else",
    mine: { ...savedDeck, id: -2 },
  });
  expect(parsed?.environment).toBe("B2");
  expect(parsed?.profile).toBe("");
  expect(parsed?.mine.id).toBeUndefined();
  expect(parsed?.mine.updated).toBeUndefined();
});
it("turns a restored panel whose saved deck has gone into an unsaved deck", () => {
  const restored = reconcileDraft(draft, []);
  expect("id" in restored.mine).toBe(false);
  expect(restored.mine.text).toBe(savedDeck.text);
  expect(reconcileDraft(draft, [savedDeck]).mine).toBe(savedDeck);
});
it("only reports a restore when a panel holds a deck", () => {
  expect(draftHasContent(draft)).toBe(true);
  expect(
    draftHasContent({
      ...draft,
      opponent: blank,
      mine: { ...blank, notes: "x" },
    }),
  ).toBe(false);
});
