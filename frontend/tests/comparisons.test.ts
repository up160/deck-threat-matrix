import { it, expect } from "vitest";
import { comparisonDecks, comparisonGap } from "../src/services/comparisons";
import type { Deck } from "../src/types";
const deck = (id: number, include = true): Deck => ({
  id,
  name: "Deck " + id,
  text: "1 Sol Ring",
  commander: "",
  owner: "",
  notes: "",
  bracket: "B2",
  include_in_comparisons: include,
});
const library = [deck(1), deck(2), deck(3, false)];
it("skips the opponent panel's own saved deck and decks left out of comparisons", () => {
  expect(comparisonDecks(library, 1).map((d) => d.id)).toEqual([2]);
  expect(comparisonDecks(library).map((d) => d.id)).toEqual([1, 2]);
  expect(comparisonDecks(library, "1").map((d) => d.id)).toEqual([1, 2]);
});
it("explains when nothing is left to compare", () => {
  expect(comparisonGap(library, 1)).toBeNull();
  expect(comparisonGap([deck(1)], 1)).toMatch(/opponent's own saved deck/);
  expect(comparisonGap([deck(3, false)])).toMatch(/Save at least one deck/);
});
import { comparisonNote } from "../src/services/comparisons";
it("lists the decks that will be compared", () => {
  expect(comparisonNote(library)).toBe("Includes Deck 1, Deck 2.");
});
it("names the opponent's own deck as skipped", () => {
  expect(comparisonNote(library, 1)).toBe(
    "Includes Deck 2. Skipping Deck 1, the opponent's own deck.",
  );
});
it("says so when no decks are included", () => {
  expect(comparisonNote([deck(1, false)])).toBe(
    "No saved decks are included yet.",
  );
});
