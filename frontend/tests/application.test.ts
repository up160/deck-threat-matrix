import { it, expect } from "vitest";
import { api } from "../src/services/application";
it("no longer serves the retired /config route", async () => {
  await expect(api("/config")).rejects.toThrow(
    "Unknown local application operation.",
  );
});
it("serves profiles through /profiles, failing loudly without storage", async () => {
  // No IndexedDB in this environment, so the user-profile read fails loudly
  // rather than pretending the library is empty.
  await expect(api("/profiles")).rejects.toThrow("storage");
});
