import { describe, expect, it } from "vitest";
import { openAllDetails } from "../src/printing";

const details = (open: boolean) => ({ open }) as HTMLDetailsElement;

describe("openAllDetails", () => {
  it("opens collapsed sections and closes only those it opened", () => {
    const closed = details(false);
    const alreadyOpen = details(true);
    const root = {
      querySelectorAll: () => [closed, alreadyOpen],
    } as unknown as ParentNode;
    const restore = openAllDetails(root);
    expect(closed.open).toBe(true);
    expect(alreadyOpen.open).toBe(true);
    restore();
    expect(closed.open).toBe(false);
    expect(alreadyOpen.open).toBe(true);
  });
});
