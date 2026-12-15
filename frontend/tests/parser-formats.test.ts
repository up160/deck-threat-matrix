import { describe, expect, it } from "vitest";
import { parseDeck } from "../src/analysis/parser";

const names = (text: string) => [...parseDeck(text).cards.keys()];

describe("deck export formats", () => {
  it("reads an inline Commander line", () => {
    const parsed = parseDeck(
      "Commander: Atraxa, Praetors' Voice\n1x Sol Ring\n4 Island",
    );
    expect(parsed.commanders).toEqual(["Atraxa, Praetors' Voice"]);
    expect(parsed.cards.get("Island")).toBe(4);
    expect(parsed.cards.get("Atraxa, Praetors' Voice")).toBe(1);
  });
  it("strips Moxfield category tags", () => {
    expect(names("1 Arcane Signet ^Ramp,#ff0000^\n1 Sol Ring #Ramp")).toEqual([
      "Arcane Signet",
      "Sol Ring",
    ]);
  });
  it("skips the Moxfield About block", () => {
    const parsed = parseDeck("About\nName Test deck\n\nDeck\n1 Sol Ring");
    expect(names("About\nName Test deck\n\nDeck\n1 Sol Ring")).toEqual([
      "Sol Ring",
    ]);
    expect(parsed.warnings).toEqual([]);
  });
  it("accepts trailing and multiplication-sign quantities", () => {
    const parsed = parseDeck("Sol Ring x1\nIsland x 4\n3× Forest");
    expect(parsed.cards.get("Sol Ring")).toBe(1);
    expect(parsed.cards.get("Island")).toBe(4);
    expect(parsed.cards.get("Forest")).toBe(3);
  });
  it("ignores type group headings and totals", () => {
    expect(
      names(
        "Total: 100\nCreatures (12)\n1 Llanowar Elves\nLands (36)\n1 Island",
      ),
    ).toEqual(["Llanowar Elves", "Island"]);
  });
});
