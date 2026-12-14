import { it, expect } from "vitest";
import { tabKeyTarget } from "../src/tabKeys";
it("moves between report tabs with the arrow keys and wraps at the ends", () => {
  expect(tabKeyTarget("ArrowRight", 0, 7)).toBe(1);
  expect(tabKeyTarget("ArrowRight", 6, 7)).toBe(0);
  expect(tabKeyTarget("ArrowLeft", 3, 7)).toBe(2);
  expect(tabKeyTarget("ArrowLeft", 0, 7)).toBe(6);
});
it("jumps to the first and last tab with Home and End", () => {
  expect(tabKeyTarget("Home", 4, 7)).toBe(0);
  expect(tabKeyTarget("End", 1, 7)).toBe(6);
});
it("ignores other keys and empty tab lists", () => {
  expect(tabKeyTarget("Enter", 2, 7)).toBeNull();
  expect(tabKeyTarget("ArrowDown", 2, 7)).toBeNull();
  expect(tabKeyTarget("ArrowRight", 0, 0)).toBeNull();
});
