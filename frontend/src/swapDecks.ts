import type { Deck } from "./types";
/**
 * Exchanges the two panels whole, saved-deck link included, so the matchup
 * can be read from the other side without copying lists by hand.
 */
export function swapDecks(
  opponent: Deck,
  mine: Deck,
): { opponent: Deck; mine: Deck } {
  return { opponent: mine, mine: opponent };
}
