import { describe, expect, it } from "vitest";
import { undoClearedPanel } from "../src/deckPanels";
import type { Deck } from "../src/types";

const deck = (over: Partial<Deck> = {}): Deck => ({
  name: "",
  commander: "",
  text: "",
  bracket: "B2",
  owner: "",
  notes: "",
  include_in_comparisons: false,
  ...over,
});

describe("undoClearedPanel", () => {
  const before = deck({ name: "Mine", text: "1 Sol Ring" });
  it("restores a panel that is still empty", () => {
    expect(undoClearedPanel(before, deck())).toBe(before);
  });
  it("keeps what was typed since the clear", () => {
    const typed = deck({ text: "1 Island" });
    expect(undoClearedPanel(before, typed)).toBe(typed);
  });
  it("keeps a saved deck loaded since the clear", () => {
    const loaded = deck({ id: 3, name: "Saved" });
    expect(undoClearedPanel(before, loaded)).toBe(loaded);
  });
});
