import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
/**
 * scripts/generate-parity.py and Prettier (frontend/.prettierrc.yaml) both
 * write this file the way JSON.stringify does. If this fails, regenerate it:
 * the deploy workflow compares it byte for byte with the generator's output.
 */
it("keeps parity.json in the layout the generator writes", () => {
  const stored = readFileSync(
    new URL("./parity.json", import.meta.url),
    "utf8",
  );
  const expected = JSON.stringify(JSON.parse(stored), null, 2) + "\n";
  // Compared as a boolean: a diff of the whole fixture would be unreadable.
  expect(stored === expected).toBe(true);
});
