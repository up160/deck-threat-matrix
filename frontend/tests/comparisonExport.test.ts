import { describe, expect, it } from "vitest";
import { comparisonCsv, comparisonMarkdown } from "../src/comparisonExport";

const rows = [
  {
    name: "Kenrith",
    readiness: 72,
    confidence: "Medium",
    weakness: "Graveyard",
  },
  { name: '=cmd, "x"', readiness: null, confidence: "Low", weakness: "a|b\nc" },
];

describe("comparisonCsv", () => {
  it("writes a header and one line per deck", () => {
    expect(comparisonCsv(rows).split("\r\n")[0]).toBe(
      "My deck,Readiness,Confidence,Biggest observed weakness",
    );
    expect(comparisonCsv(rows).split("\r\n")[1]).toBe(
      "Kenrith,72%,Medium,Graveyard",
    );
  });
  it("quotes awkward cells and neutralises formulas", () => {
    expect(comparisonCsv(rows).split("\r\n")[2]).toBe(
      '"\'=cmd, ""x""",,Low,"a|b\nc"',
    );
  });
});

describe("comparisonMarkdown", () => {
  it("builds a table with escaped pipes and a dash for missing readiness", () => {
    const out = comparisonMarkdown(rows);
    expect(out).toContain("| Kenrith | 72% | Medium | Graveyard |");
    expect(out).toContain('| =cmd, "x" | — | Low | a\\|b c |');
  });
});
