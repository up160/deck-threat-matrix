import { describe, expect, it } from "vitest";
import { reportFilename } from "../src/reportFilename";

describe("reportFilename", () => {
  it("names both decks", () => {
    expect(reportFilename("Atraxa, Praetors’ Voice", "My Deck", "md")).toBe(
      "deck-threat-atraxa-praetors-voice-vs-my-deck.md",
    );
  });
  it("strips accents and punctuation", () => {
    expect(reportFilename("Kenrith’s Café!", "Æ/Ü", "json")).toBe(
      "deck-threat-kenrith-s-cafe-vs-u.json",
    );
  });
  it("uses the one name that exists", () => {
    expect(reportFilename("", "Mine", "md")).toBe("deck-threat-mine.md");
  });
  it("falls back to the generic name", () => {
    expect(reportFilename("", "  ", "json")).toBe("deck-threat-report.json");
  });
  it("keeps long names short", () => {
    expect(reportFilename("a".repeat(100), "b", "md").length).toBeLessThan(80);
  });
});
