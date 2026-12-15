import { describe, expect, it } from "vitest";
import { leaveOut, leaveOutLabel } from "../src/leaveOut";
import type { Deck } from "../src/types";

const deck = (id: number, over: Partial<Deck> = {}): Deck => ({
  id,
  name: "Atraxa",
  text: "1 Sol Ring",
  commander: "",
  owner: "",
  notes: "",
  bracket: "B2",
  include_in_comparisons: true,
  ...over,
});

describe("leaveOut", () => {
  it("clears the flag on the matching panel deck only", () => {
    expect(leaveOut(deck(1), 1).include_in_comparisons).toBe(false);
    const other = deck(2);
    expect(leaveOut(other, 1)).toBe(other);
  });
  it("keeps the panel's unsaved text", () => {
    expect(leaveOut(deck(1, { text: "edited" }), 1).text).toBe("edited");
  });
});

describe("leaveOutLabel", () => {
  it("adds the owner when there is one", () => {
    expect(leaveOutLabel(deck(1, { owner: "Sam" }))).toBe("Atraxa (Sam)");
    expect(leaveOutLabel(deck(1, { name: " " }))).toBe("Unnamed deck");
  });
});

import { includeAgain } from "../src/leaveOut";
describe("includeAgain", () => {
  it("switches the flag back on for the matching panel deck only", () => {
    const off = deck(1, { include_in_comparisons: false });
    expect(includeAgain(off, 1).include_in_comparisons).toBe(true);
    const other = deck(2, { include_in_comparisons: false });
    expect(includeAgain(other, 1)).toBe(other);
  });
  it("undoes leaveOut", () => {
    const d = deck(1);
    expect(includeAgain(leaveOut(d, 1), 1)).toEqual(d);
  });
});
