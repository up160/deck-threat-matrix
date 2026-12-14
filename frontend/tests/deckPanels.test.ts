import { it, expect } from "vitest";
import { forgetDeletedDeck } from "../src/deckPanels";
import type { Deck } from "../src/types";
const saved: Deck = {
  id: 3,
  name: "Answers",
  text: "1 Sol Ring",
  commander: "Kenrith, the Returned King",
  owner: "Me",
  notes: "Notes",
  bracket: "B3",
  include_in_comparisons: true,
  updated: "2026-12-14T10:00:00.000Z",
};
it("turns a panel holding the deleted deck into an unsaved deck with the same contents", () => {
  const panel = forgetDeletedDeck(saved, 3);
  expect(panel.id).toBeUndefined();
  expect(panel.updated).toBeUndefined();
  expect(panel).toEqual({ ...saved, id: undefined, updated: undefined });
  expect("id" in panel).toBe(false);
  expect(saved.id).toBe(3);
});
it("leaves panels holding other or unsaved decks unchanged", () => {
  expect(forgetDeletedDeck(saved, 4)).toBe(saved);
  const unsaved = { ...saved, id: undefined };
  expect(forgetDeletedDeck(unsaved, 3)).toBe(unsaved);
});
