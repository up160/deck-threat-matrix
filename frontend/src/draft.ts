import type { Deck } from "./types";
import { forgetDeletedDeck } from "./deckPanels";
/** Unsaved panel inputs kept on this device so a reload does not lose them. */
export type Draft = {
  opponent: Deck;
  mine: Deck;
  environment: "B2" | "B3";
  profile: string;
};
const limits: Record<string, number> = {
  name: 200,
  text: 60000,
  commander: 300,
  owner: 200,
  notes: 10000,
};
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function panel(value: unknown): Deck | null {
  if (!record(value)) return null;
  for (const [field, limit] of Object.entries(limits))
    if (typeof value[field] !== "string" || value[field].length > limit)
      return null;
  if (
    !["B2", "B3"].includes(String(value.bracket)) ||
    typeof value.include_in_comparisons !== "boolean"
  )
    return null;
  const id =
    Number.isSafeInteger(value.id) && (value.id as number) > 0
      ? (value.id as number)
      : undefined;
  return {
    name: value.name as string,
    text: value.text as string,
    commander: value.commander as string,
    owner: value.owner as string,
    notes: value.notes as string,
    bracket: value.bracket as Deck["bracket"],
    include_in_comparisons: value.include_in_comparisons,
    ...(id !== undefined ? { id } : {}),
    ...(id !== undefined && typeof value.updated === "string"
      ? { updated: value.updated }
      : {}),
  };
}
/** Validates a stored draft. Anything unreadable is discarded rather than trusted. */
export function parseDraft(value: unknown): Draft | null {
  if (!record(value)) return null;
  const opponent = panel(value.opponent),
    mine = panel(value.mine);
  if (!opponent || !mine) return null;
  const environment = value.environment === "B3" ? "B3" : "B2";
  // Built-in or user profile name; the app drops it if that profile has gone.
  const profile =
    typeof value.profile === "string" && value.profile.length <= 60
      ? value.profile
      : "";
  return { opponent, mine, environment, profile };
}
/** A panel whose saved deck has since gone keeps its contents as an unsaved deck. */
export function reconcileDraft(draft: Draft, library: Deck[]): Draft {
  const keep = (deck: Deck) =>
    deck.id === undefined || library.some((d) => d.id === deck.id)
      ? deck
      : forgetDeletedDeck(deck, deck.id);
  return { ...draft, opponent: keep(draft.opponent), mine: keep(draft.mine) };
}
/** Whether a restored draft holds anything worth telling the player about. */
export function draftHasContent(draft: Draft): boolean {
  return [draft.opponent, draft.mine].some((deck) =>
    [deck.name, deck.commander, deck.text].some((value) => value.trim()),
  );
}
