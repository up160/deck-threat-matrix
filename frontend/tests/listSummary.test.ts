import { it, expect } from "vitest";
import { listSummary } from "../src/listSummary";
const full =
  "COMMANDER\n1 Kenrith, the Returned King\n\nDECK\n1 Sol Ring\n1 Arcane Signet\n" +
  "60 Island\n37 Plains\n\nSIDEBOARD\n1 Rest in Peace\n";
it("counts cards rather than lines, ignoring headings and sideboard", () => {
  expect(listSummary(full)).toBe(
    "100 cards · full 100-card list · commander included · 1 sideboard/maybeboard excluded",
  );
});
it("counts a separately entered commander once, even when it is also listed", () => {
  const text = "1 Kenrith, the Returned King\n1 Sol Ring\n10 Plains";
  expect(listSummary(text, "Kenrith, the Returned King")).toBe(
    "12 cards · partial list · commander included",
  );
  expect(listSummary("1 Sol Ring", "Kenrith, the Returned King")).toBe(
    "2 cards · partial list · commander included",
  );
});
it("flags oversized lists, partners and missing commanders", () => {
  expect(listSummary("101 Island")).toBe(
    "101 cards · oversized list · no commander identified",
  );
  expect(
    listSummary("1 Sol Ring", "Thrasios, Triton Hero; Tymna the Weaver"),
  ).toBe("3 cards · partial list · 2 commanders included");
  expect(listSummary("1 Sol Ring")).toBe(
    "1 card · partial list · no commander identified",
  );
});
it("reports an empty panel plainly", () => {
  expect(listSummary("  \n ")).toBe("No cards yet");
});
