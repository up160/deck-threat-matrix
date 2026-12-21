import type { Deck } from "../types";
import { isSameDeck } from "../deckIdentity";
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
 * Display names for a set of decks. A name used more than once gets the owner
 * added, and a running number when the owner does not tell them apart.
 */
export function deckLabels(decks: Deck[]): string[] {
  const base = decks.map((d) => d.name.trim() || "Unnamed deck");
  const withOwner = decks.map((d, i) => {
    const same = base.filter((n) => n === base[i]).length > 1;
    return same ? `${base[i]} (${d.owner.trim() || "no owner"})` : base[i];
  });
  const seen = new Map<string, number>();
  return withOwner.map((label) => {
    const total = withOwner.filter((l) => l === label).length;
    if (total < 2) return label;
    const n = (seen.get(label) ?? 0) + 1;
    seen.set(label, n);
    return `${label} #${n}`;
  });
}
/**
 * A short note saying which saved decks "Analyse against all my decks" will
 * use, and which included deck is skipped as the opponent's own.
 */
export function comparisonNote(library: Deck[], opponentId?: unknown): string {
  const used = comparisonDecks(library, opponentId);
  const skipped = comparisonDecks(library).filter((d) => !used.includes(d));
  const labels = deckLabels([...used, ...skipped]);
  const usedLabels = labels.slice(0, used.length);
  const skippedLabels = labels.slice(used.length);
  const list = used.length
    ? `Includes ${usedLabels.join(", ")}.`
    : "No saved decks are included yet.";
  return skipped.length
    ? `${list} Skipping ${skippedLabels.join(", ")}, the opponent's own deck.`
    : list;
}
/**
 * What the toggle on a results row should offer for the saved deck the row was
 * worked out from: null when that deck is no longer in the library, including
 * when an import has given its id to a different deck.
 */
export function comparisonToggle(
  library: Deck[],
  compared: Deck | undefined,
): { label: "Leave out" | "Include"; include: boolean } | null {
  const deck = compared && library.find((d) => d.id === compared.id);
  if (!deck || !isSameDeck(compared, deck)) return null;
  return deck.include_in_comparisons
    ? { label: "Leave out", include: false }
    : { label: "Include", include: true };
}
