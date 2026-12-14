import type { Deck } from "./types";
/** A panel still holding a deleted deck keeps its contents as an unsaved deck. */
export function forgetDeletedDeck(panel: Deck, deletedId: number): Deck {
  if (panel.id !== deletedId) return panel;
  const unsaved = { ...panel };
  delete unsaved.id;
  delete unsaved.updated;
  return unsaved;
}
