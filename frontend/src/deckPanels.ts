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
/**
 * Warning for actions that blank both panels (a library import), naming the
 * panels that hold unsaved work; null when nothing would be lost.
 */
export function unsavedPanelsWarning(
  opponent: Deck,
  mine: Deck,
  library: Deck[],
): string | null {
  const panels = [
    hasUnsavedEdits(opponent, library) ? "opponent" : "",
    hasUnsavedEdits(mine, library) ? "my deck" : "",
  ].filter(Boolean);
  if (!panels.length) return null;
  return `Replacing the library clears both deck panels. The ${panels.join(" and ")} panel${panels.length > 1 ? "s hold" : " holds"} unsaved inputs that will be lost; save them first if you want to keep them.`;
}
/** Same panel contents and saved-deck link. */
function samePanel(a: Deck, b: Deck): boolean {
  return a.id === b.id && savedFields.every((field) => a[field] === b[field]);
}
/**
 * Panel contents after undoing a delete: a panel still exactly as the delete
 * left it goes back to how it was before; one edited since is left alone.
 */
export function undoDeletedPanel(
  before: Deck,
  afterDelete: Deck,
  current: Deck,
): Deck {
  return samePanel(current, afterDelete) ? before : current;
}
/**
 * Panel contents after undoing a Clear: a panel still empty gets its old
 * contents back; one filled in since is left alone.
 */
export function undoClearedPanel(before: Deck, current: Deck): Deck {
  const empty =
    current.id === undefined &&
    [
      current.name,
      current.commander,
      current.text,
      current.owner,
      current.notes,
    ]
      .map((value) => value.trim())
      .every((value) => !value);
  return empty ? before : current;
}
