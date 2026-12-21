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
it("tells decks with the same name apart by owner, then by number", () => {
  const a = { ...deck(1), name: "Atraxa", owner: "Sam" };
  const b = { ...deck(2), name: "Atraxa", owner: "Priya" };
  const c = { ...deck(3), name: "Atraxa", owner: "Priya" };
  const d = { ...deck(4), name: "Atraxa", owner: "" };
  expect(comparisonNote([a, b])).toBe("Includes Atraxa (Sam), Atraxa (Priya).");
  expect(comparisonNote([b, c])).toBe(
    "Includes Atraxa (Priya) #1, Atraxa (Priya) #2.",
  );
  expect(comparisonNote([a, d])).toBe(
    "Includes Atraxa (Sam), Atraxa (no owner).",
  );
});
it("labels the skipped duplicate too", () => {
  const a = { ...deck(1), name: "Atraxa", owner: "Sam" };
  const b = { ...deck(2), name: "Atraxa", owner: "Priya" };
  expect(comparisonNote([a, b], 1)).toBe(
    "Includes Atraxa (Priya). Skipping Atraxa (Sam), the opponent's own deck.",
  );
});
import { comparisonToggle } from "../src/services/comparisons";
it("offers Leave out for an included deck and Include for a left-out one", () => {
  expect(comparisonToggle(library, deck(1))).toEqual({
    label: "Leave out",
    include: false,
  });
  expect(comparisonToggle(library, deck(3))).toEqual({
    label: "Include",
    include: true,
  });
});
it("offers no toggle for a deck that is no longer saved", () => {
  expect(comparisonToggle(library, deck(99))).toBeNull();
  expect(comparisonToggle(library, undefined)).toBeNull();
});
it("offers no toggle on a results row whose id an import gave to another deck", () => {
  const imported = { ...deck(1), name: "Krenko goblins", text: "1 Forest" };
  expect(comparisonToggle([imported], deck(1))).toBeNull();
  // Editing or renaming the deck itself keeps the toggle.
  expect(
    comparisonToggle([{ ...deck(1), text: "2 Forest" }], deck(1)),
  ).not.toBeNull();
  expect(
    comparisonToggle([{ ...deck(1), name: "Renamed" }], deck(1)),
  ).not.toBeNull();
});
