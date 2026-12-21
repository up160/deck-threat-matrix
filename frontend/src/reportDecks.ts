export type Side = "opponent" | "mine";
type Saved = { id?: number };
/**
 * For each deck panel, the report deck it held when the analysis ran: which
 * side of the report, and its saved id if it had one. Null when the panel's
 * deck isn't in the report.
 */
export type AnalysedPanels = Record<Side, { side: Side; id?: number } | null>;
/** `mine` is null for a library comparison, whose reports use saved decks instead. */
export function analysedPanels(
  opponent: Saved,
  mine: Saved | null,
): AnalysedPanels {
  return {
    opponent: { side: "opponent", id: opponent.id },
    mine: mine && { side: "mine", id: mine.id },
  };
}
/** Keeps track through Swap, which exchanges the panels whole. */
export function swapPanels(panels: AnalysedPanels): AnalysedPanels {
  return { opponent: panels.mine, mine: panels.opponent };
}
/** Keeps track when saving a panel gives its deck an id. */
export function panelSaved(
  panels: AnalysedPanels,
  panel: Side,
  before: number | undefined,
  after: number | undefined,
): AnalysedPanels {
  const held = panels[panel];
  return held && held.id === before
    ? { ...panels, [panel]: { ...held, id: after } }
    : panels;
}
/** The panel that still holds this side of the report, or null if another deck was loaded there. */
export function panelHolding(
  panels: AnalysedPanels,
  side: Side,
  now: Record<Side, Saved>,
): Side | null {
  for (const panel of ["opponent", "mine"] as const) {
    const held = panels[panel];
    if (held?.side === side) return held.id === now[panel].id ? panel : null;
  }
  return null;
}
/**
 * The saved deck behind the report on screen, once a fix to `seen` is stored.
 * Another report may have been opened meanwhile; that one keeps its own deck.
 */
export function fixedReportDeck<T>(
  current: T | null,
  seen: T,
  fixed: T,
): T | null {
  return current === seen ? fixed : current;
}
/** Tells reports apart. Decks in one library comparison can share a time, so the deck counts too. */
export function reportKey(
  report: { generated: string },
  savedDeckId?: number,
): string {
  return `${report.generated} ${savedDeckId ?? ""}`;
}
