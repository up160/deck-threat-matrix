import { it, expect } from "vitest";
import { swapDecks } from "../src/swapDecks";
import type { Deck } from "../src/types";
const base: Deck = {
  name: "",
  text: "",
  commander: "",
  owner: "",
  notes: "",
  bracket: "B2",
  include_in_comparisons: false,
};
it("exchanges both panels whole, keeping each saved deck link", () => {
  const scouted = { ...base, text: "1 Mana Crypt", commander: "Kinnan" };
  const saved = { ...base, id: 7, name: "Answers", bracket: "B3" as const };
  const swapped = swapDecks(scouted, saved);
  expect(swapped.opponent).toBe(saved);
  expect(swapped.mine).toBe(scouted);
  expect(swapped.opponent.id).toBe(7);
  const back = swapDecks(swapped.opponent, swapped.mine);
  expect(back).toEqual({ opponent: scouted, mine: saved });
});
