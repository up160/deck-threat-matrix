import type { Deck } from "./types";
/** What the page last saw of a saved deck. */
export type SeenDeck = Pick<Deck, "name" | "text">;
/**
 * Whether the deck stored under an id is still the one the page saw there. An
 * import reuses ids, so an id alone can lead to a different deck. A deck that
 * was renamed or edited in another tab keeps its other half; a different deck
 * shares neither.
 */
export function isSameDeck(seen: SeenDeck, stored: SeenDeck): boolean {
  return seen.name === stored.name || seen.text === stored.text;
}
