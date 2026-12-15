import { describe, expect, it, vi } from "vitest";
import { revealResults } from "../src/revealResults";

const fake = () => ({ focus: vi.fn(), scrollIntoView: vi.fn() });

describe("revealResults", () => {
  it("scrolls smoothly then focuses without a second scroll", () => {
    const el = fake();
    expect(revealResults(el, false)).toBe(true);
    expect(el.scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });
    expect(el.focus).toHaveBeenCalledWith({ preventScroll: true });
  });
  it("scrolls instantly when reduced motion is preferred", () => {
    const el = fake();
    revealResults(el, true);
    expect(el.scrollIntoView).toHaveBeenCalledWith({
      behavior: "auto",
      block: "start",
    });
  });
  it("does nothing when the heading is not on the page", () => {
    expect(revealResults(null, false)).toBe(false);
  });
});
