import type { Deck } from "./types";
/** The deck with its comparison flag cleared; a panel holding another deck is returned as is. */
export function leaveOut(panel: Deck, id: number): Deck {
  return panel.id === id && panel.include_in_comparisons
    ? { ...panel, include_in_comparisons: false }
    : panel;
}
/** Button text that tells two decks with the same name apart. */
export function leaveOutLabel(deck: Deck): string {
  const name = deck.name.trim() || "Unnamed deck";
  return deck.owner.trim() ? `${name} (${deck.owner.trim()})` : name;
}
/** Reverse of leaveOut: switch the flag back on for the matching panel deck. */
export function includeAgain(panel: Deck, id: number): Deck {
  return panel.id === id && !panel.include_in_comparisons
    ? { ...panel, include_in_comparisons: true }
    : panel;
}
