import type { Deck } from "./types";
/** A panel still holding a deleted deck keeps its contents as an unsaved deck. */
export function forgetDeletedDeck(panel: Deck, deletedId: number): Deck {
  if (panel.id !== deletedId) return panel;
  const unsaved = { ...panel };
  delete unsaved.id;
  delete unsaved.updated;
  return unsaved;
}
const savedFields = [
  "name",
  "commander",
  "text",
  "bracket",
  "owner",
  "notes",
  "include_in_comparisons",
] as const;
/**
 * True when replacing the panel would lose work: anything typed into an
 * unsaved panel, or any field that differs from the saved copy.
 */
export function hasUnsavedEdits(panel: Deck, library: Deck[]): boolean {
  if (panel.id === undefined)
    return [panel.name, panel.commander, panel.text, panel.owner, panel.notes]
      .map((value) => value.trim())
      .some(Boolean);
  const saved = library.find((deck) => deck.id === panel.id);
  if (!saved) return true;
  return savedFields.some((field) => panel[field] !== saved[field]);
}
