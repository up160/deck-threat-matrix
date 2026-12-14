import { it, expect } from "vitest";
import {
  forgetDeletedDeck,
  hasUnsavedEdits,
  undoDeletedPanel,
  unsavedPanelsWarning,
} from "../src/deckPanels";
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
const blankPanel: Deck = {
  name: "",
  text: "",
  commander: "",
  owner: "",
  notes: "",
  bracket: "B2",
  include_in_comparisons: false,
};
it("treats an empty unsaved panel as safe to replace, even after changing its settings", () => {
  expect(hasUnsavedEdits(blankPanel, [saved])).toBe(false);
  expect(
    hasUnsavedEdits(
      {
        ...blankPanel,
        name: "  ",
        bracket: "B3",
        include_in_comparisons: true,
      },
      [saved],
    ),
  ).toBe(false);
});
it("protects anything typed into an unsaved panel", () => {
  expect(hasUnsavedEdits({ ...blankPanel, text: "1 Sol Ring" }, [])).toBe(true);
  expect(hasUnsavedEdits({ ...blankPanel, commander: "Kenrith" }, [])).toBe(
    true,
  );
  expect(hasUnsavedEdits({ ...blankPanel, notes: "Watch the wheel" }, [])).toBe(
    true,
  );
});
it("compares a saved panel with its library copy", () => {
  expect(hasUnsavedEdits({ ...saved }, [saved])).toBe(false);
  expect(hasUnsavedEdits({ ...saved, text: "1 Mana Crypt" }, [saved])).toBe(
    true,
  );
  expect(hasUnsavedEdits({ ...saved, bracket: "B2" }, [saved])).toBe(true);
  expect(
    hasUnsavedEdits({ ...saved, include_in_comparisons: false }, [saved]),
  ).toBe(true);
});
it("treats a saved panel whose deck has gone from the library as unsaved work", () => {
  expect(hasUnsavedEdits({ ...saved }, [])).toBe(true);
});
it("warns before an import clears panels holding unsaved work, and only then", () => {
  expect(unsavedPanelsWarning(blankPanel, { ...saved }, [saved])).toBeNull();
  expect(
    unsavedPanelsWarning({ ...blankPanel, text: "1 Sol Ring" }, saved, [saved]),
  ).toMatch(/The opponent panel holds unsaved inputs/);
  expect(
    unsavedPanelsWarning({ ...blankPanel, text: "1 Sol Ring" }, saved, []),
  ).toMatch(/The opponent and my deck panels hold unsaved inputs/);
});
it("undoing a delete restores untouched panels and keeps later edits", () => {
  const afterDelete = forgetDeletedDeck(saved, 3);
  expect(undoDeletedPanel(saved, afterDelete, { ...afterDelete })).toBe(saved);
  expect(undoDeletedPanel(saved, blankPanel, { ...blankPanel })).toBe(saved);
  const edited = { ...blankPanel, text: "1 Mana Crypt" };
  expect(undoDeletedPanel(saved, blankPanel, edited)).toBe(edited);
});
