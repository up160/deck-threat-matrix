import { expect, it } from "vitest";
import { afterImport } from "../src/afterImport";
it("drops the pending Undo and the old panels before reloading the library", async () => {
  const steps: string[] = [];
  await afterImport({
    clearNotice: () => steps.push("notice and Undo"),
    clearPanels: () => steps.push("panels"),
    reload: async () => void steps.push("library"),
  });
  expect(steps).toEqual(["notice and Undo", "panels", "library"]);
});
it("drops them even when the reload fails", async () => {
  const steps: string[] = [];
  await expect(
    afterImport({
      clearNotice: () => steps.push("notice and Undo"),
      clearPanels: () => steps.push("panels"),
      reload: () => Promise.reject(new Error("Storage is busy")),
    }),
  ).rejects.toThrow("Storage is busy");
  expect(steps).toEqual(["notice and Undo", "panels"]);
});
