import type { Deck } from "../types";
/**
 * Saved decks to compare against the opponent list. The opponent panel's own
 * saved deck is skipped: analysing a deck against itself tells you nothing.
 */
export function comparisonDecks(library: Deck[], opponentId?: unknown): Deck[] {
  return library.filter(
    (deck) =>
      deck.include_in_comparisons &&
      !(typeof opponentId === "number" && deck.id === opponentId),
  );
}
/** Why a library comparison cannot run, or null when it can. */
export function comparisonGap(
  library: Deck[],
  opponentId?: unknown,
): string | null {
  if (comparisonDecks(library, opponentId).length) return null;
  return comparisonDecks(library).length
    ? "The only deck included in comparisons is the opponent's own saved deck. Include another saved deck to compare."
    : "Save at least one deck with Include in my library comparisons enabled.";
}
/**
 * A short note saying which saved decks "Analyse against all my decks" will
 * use, and which included deck is skipped as the opponent's own.
 */
export function comparisonNote(library: Deck[], opponentId?: unknown): string {
  const used = comparisonDecks(library, opponentId);
  const skipped = comparisonDecks(library).filter((d) => !used.includes(d));
  const list = used.length
    ? `Includes ${used.map((d) => d.name || "Unnamed deck").join(", ")}.`
    : "No saved decks are included yet.";
  return skipped.length
    ? `${list} Skipping ${skipped.map((d) => d.name || "Unnamed deck").join(", ")}, the opponent's own deck.`
    : list;
}
