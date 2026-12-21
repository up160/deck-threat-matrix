import { describe, expect, it } from "vitest";
import { parseDeck, sameCard } from "../src/analysis/parser";
import { analyseDeck } from "../src/analysis/deckAnalyser";
import { listSummary } from "../src/listSummary";
import type { CardData, CardProvider } from "../src/analysis/model";

const bridge = "Esika, God of the Tree // The Prismatic Bridge";
const card = (name: string, type_line: string): CardData => ({
  name,
  type_line,
  oracle_text: "",
  cmc: 5,
  colors: [],
  color_identity: [],
  keywords: [],
  legalities: { commander: "legal" },
  prices: {},
  card_faces: [],
});
const esika = card(bridge, "Legendary Creature — God");
/** Resolves the given names the way Scryfall would, without a network. */
function provider(known: Record<string, CardData>): CardProvider {
  const get = (name: string) => known[name] ?? null;
  return {
    store: {
      cached: async (name) => ({ hit: true, card: get(name) }),
      cache: async () => undefined,
    },
    prefetch: async () => undefined,
    resolve: async (name) =>
      get(name) ? [get(name), "cache"] : [null, "unmatched or ambiguous"],
  };
}
const client = provider({
  [bridge]: esika,
  "Esika, God of the Tree": esika,
  "The Prismatic Bridge": esika,
  "Esika God of the Tree": esika,
  Forest: card("Forest", "Basic Land — Forest"),
  "Sol Ring": card("Sol Ring", "Artifact"),
});
const analyse = (commander: string, text: string) =>
  analyseDeck({ name: "Deck", commander, text }, client);

describe("sameCard", () => {
  it("ignores apostrophe style, accents, case and which faces are written", () => {
    expect(sameCard("Atraxa, Praetors’ Voice", "atraxa, praetors' voice")).toBe(
      true,
    );
    expect(sameCard("Séance", "Seance")).toBe(true);
    expect(sameCard("Jötun Grunt", "Jo\u0308tun Grunt")).toBe(true);
    expect(sameCard("Æther Vial", "Aether Vial")).toBe(true);
    expect(sameCard(bridge, "Esika, God of the Tree")).toBe(true);
    expect(sameCard("The Prismatic Bridge", bridge)).toBe(true);
    expect(
      sameCard("Esika, God of the Tree/The Prismatic Bridge", bridge),
    ).toBe(true);
  });
  it("keeps different cards apart", () => {
    expect(sameCard("Esika, God of the Tree", "Esika's Chariot")).toBe(false);
    expect(sameCard("Fire // Ice", "Fire // Water")).toBe(false);
  });
});

describe("a commander spelled differently in the field and the list", () => {
  it("is counted once by the parser and the panel summary", () => {
    for (const [field, listed] of [
      ["Esika, God of the Tree", bridge],
      [bridge, "Esika, God of the Tree"],
      ["Atraxa, Praetors' Voice", "Atraxa, Praetors’ Voice"],
      ["Tivit, Seller of Secrets", "TIVIT, Seller of Secrets"],
      ["Marchesa, Dealer of Deáth", "Marchesa, Dealer of Death"],
    ]) {
      const parsed = parseDeck(`1 ${listed}\n99 Forest`, field);
      expect([...parsed.cards]).toEqual([
        [listed, 1],
        ["Forest", 99],
      ]);
      expect(parsed.commanders).toEqual([listed]);
      expect(listSummary(`1 ${listed}\n99 Forest`, field)).toBe(
        "100 cards · full 100-card list · commander included",
      );
    }
  });
  it("is counted once when a Commander section and the main list differ", () => {
    const parsed = parseDeck(
      `Commander\n1 Esika, God of the Tree\n\nDeck\n1 ${bridge}\n99 Forest`,
    );
    expect(parsed.commanders).toEqual(["Esika, God of the Tree"]);
    expect([...parsed.cards.values()]).toEqual([1, 99]);
  });
  it("gives the same report as matching names", async () => {
    const same = await analyse(bridge, `1 ${bridge}\n99 Forest`);
    expect(same.confidence.level).toBe("High");
    expect(
      await analyse("Esika, God of the Tree", `1 ${bridge}\n99 Forest`),
    ).toEqual(same);
  });
});

describe("two names that resolve to the same card", () => {
  it("are one commander when only the card data shows they match", async () => {
    // No comma: the names differ, and only Scryfall's answer ties them together.
    const report = await analyse(
      "Esika God of the Tree",
      `99 Forest\n1 ${bridge}`,
    );
    expect(report.supplied).toBe(100);
    expect(report.resolved).toBe(100);
    expect(report.commander).toEqual([bridge]);
    expect(report.warnings).toEqual([]);
    expect(report.confidence.level).toBe("High");
    expect(report.cards.find((c) => c.name === bridge)?.quantity).toBe(1);
  });
  it("are one commander when both are in the Commander field", async () => {
    const report = await analyse(
      "Esika God of the Tree; The Prismatic Bridge",
      "99 Forest",
    );
    expect(report.supplied).toBe(100);
    expect(report.commander).toEqual([bridge]);
    expect(report.identity_known).toBe(true);
    expect(report.warnings).toEqual([]);
  });
  it("still count as two copies of a card that isn't the commander", async () => {
    for (const twice of [
      "1 Sol Ring\n1 Sol Ring",
      "2 Sol Ring",
      `1 ${bridge}\n1 The Prismatic Bridge`,
    ]) {
      const report = await analyse("", `${twice}\n98 Forest`);
      expect(report.supplied).toBe(100);
      expect(report.warnings).toContainEqual(
        expect.stringContaining("appears 2 times; check singleton legality"),
      );
    }
  });
});
