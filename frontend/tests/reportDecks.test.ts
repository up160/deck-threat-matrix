import { describe, expect, it } from "vitest";
import {
  analysedPanels,
  fixedReportDeck,
  panelHolding,
  panelSaved,
  reportKey,
  swapPanels,
} from "../src/reportDecks";

const saved = (id?: number) => ({ id });

describe("the panel holding a report's deck", () => {
  it("is the one it was analysed from", () => {
    const at = analysedPanels(saved(5), saved());
    const now = { opponent: saved(5), mine: saved() };
    expect(panelHolding(at, "opponent", now)).toBe("opponent");
    expect(panelHolding(at, "mine", now)).toBe("mine");
  });
  it("follows a swap and a swap back", () => {
    const at = swapPanels(analysedPanels(saved(5), saved()));
    const now = { opponent: saved(), mine: saved(5) };
    expect(panelHolding(at, "opponent", now)).toBe("mine");
    expect(panelHolding(at, "mine", now)).toBe("opponent");
    expect(swapPanels(at)).toEqual(analysedPanels(saved(5), saved()));
  });
  it("is none once another deck is loaded there", () => {
    const at = analysedPanels(saved(5), saved());
    const now = { opponent: saved(6), mine: saved(7) };
    expect(panelHolding(at, "opponent", now)).toBeNull();
    expect(panelHolding(at, "mine", now)).toBeNull();
  });
  it("is still that panel after an unsaved deck is saved", () => {
    const at = panelSaved(
      analysedPanels(saved(5), saved()),
      "mine",
      undefined,
      9,
    );
    const now = { opponent: saved(5), mine: saved(9) };
    expect(panelHolding(at, "mine", now)).toBe("mine");
    // Saving a deck the report isn't about changes nothing.
    expect(panelSaved(at, "opponent", 6, 6)).toEqual(at);
  });
  it("is never my panel for a library-comparison report", () => {
    const at = analysedPanels(saved(5), null);
    const now = { opponent: saved(5), mine: saved() };
    expect(panelHolding(at, "opponent", now)).toBe("opponent");
    expect(panelHolding(at, "mine", now)).toBeNull();
  });
});

it("gives every report shown its own key, so suggestions start afresh", () => {
  const first = { generated: "2026-12-01T10:00:00.000Z" };
  const later = { generated: "2026-12-01T10:05:00.000Z" };
  expect(reportKey(first, 1)).toBe(reportKey({ ...first }, 1));
  expect(reportKey(first, 1)).not.toBe(reportKey(later, 1));
  // Two decks in one library comparison can finish in the same millisecond.
  expect(reportKey(first, 1)).not.toBe(reportKey(first, 2));
});

it("keeps the report opened while a saved-deck fix was being written", () => {
  const a = { id: 1, name: "A" };
  const fixedA = { id: 1, name: "A, fixed" };
  const b = { id: 2, name: "B" };
  expect(fixedReportDeck(a, a, fixedA)).toBe(fixedA);
  expect(fixedReportDeck(b, a, fixedA)).toBe(b);
  // A matchup report, or none, has no saved deck to replace either.
  expect(fixedReportDeck(null, a, fixedA)).toBeNull();
});
