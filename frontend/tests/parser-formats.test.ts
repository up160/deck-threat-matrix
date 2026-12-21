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

const total = (text: string, commander = "") =>
  [...parseDeck(text, commander).cards.values()].reduce((a, b) => a + b, 0);

describe("lists grouped by card type", () => {
  const groups = [
    "Commander (1)\n1 Atraxa, Praetors' Voice",
    "Creatures (2)\n1 Birds of Paradise\n1 Llanowar Elves",
    "Lands (30)\n30 Forest",
  ];
  it("ends the commander section at a type heading, blank line or not", () => {
    for (const separator of ["\n", "\n\n"]) {
      const parsed = parseDeck(groups.join(separator));
      expect(parsed.commanders).toEqual(["Atraxa, Praetors' Voice"]);
      expect(parsed.cards.get("Forest")).toBe(30);
      expect(total(groups.join(separator))).toBe(33);
      expect(parsed.warnings).toEqual([]);
    }
  });
  it("ends a sideboard, maybeboard or companion at a type heading after a blank line", () => {
    for (const section of ["Sideboard (1)", "Maybeboard", "Companion"]) {
      const parsed = parseDeck(
        `${section}\n1 Duress\n\nLands (2)\n1 Island\n1 Forest`,
      );
      expect([...parsed.cards.keys()]).toEqual(["Island", "Forest"]);
      expect(parsed.excluded).toEqual(["1 Duress"]);
      expect(parsed.warnings).toEqual([]);
    }
  });
  it("keeps cards out after a type heading with no blank line, and says so", () => {
    const parsed = parseDeck(
      "1 Sol Ring\nSideboard (1)\n1 Duress\nLands (2)\n1 Island\n1 Forest",
    );
    expect([...parsed.cards.keys()]).toEqual(["Sol Ring"]);
    expect(parsed.excluded).toEqual(["1 Duress", "1 Island", "1 Forest"]);
    expect(parsed.warnings).toEqual([
      "The cards under “Lands (2)” were left out because they follow a sideboard or maybeboard with no blank line between. If they belong in the deck, add a blank line above the heading.",
    ]);
  });
  it("does not question a grouped sideboard under a full 100-card list", () => {
    const parsed = parseDeck(
      "100 Forest\nSideboard (2)\nCreatures (1)\n1 Llanowar Elves\nLands (1)\n1 Island",
    );
    expect(parsed.excluded).toEqual(["1 Llanowar Elves", "1 Island"]);
    expect(parsed.warnings).toEqual([]);
  });
  it("does not question the first group inside a sideboard", () => {
    const parsed = parseDeck("1 Sol Ring\nSideboard (1)\nLands (1)\n1 Island");
    expect(parsed.excluded).toEqual(["1 Island"]);
    expect(parsed.warnings).toEqual([]);
  });
  it("still leaves a total line inside its section", () => {
    const parsed = parseDeck("Commander\nTotal: 1\n1 Atraxa\n\n1 Sol Ring");
    expect(parsed.commanders).toEqual(["Atraxa"]);
  });
});
