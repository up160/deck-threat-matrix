import { describe, expect, it } from "vitest";
import { MAX_DECK_FILE_BYTES, readDeckFile } from "../src/deckFile";

describe("readDeckFile", () => {
  it("reads a text file", async () => {
    const file = new File(["1 Sol Ring"], "deck.txt", { type: "text/plain" });
    expect(await readDeckFile(file)).toBe("1 Sol Ring");
  });
  it("accepts a deck file with no reported type", async () => {
    expect(await readDeckFile(new File(["1 Island"], "deck.dec"))).toBe(
      "1 Island",
    );
  });
  it("refuses files over the limit", async () => {
    const big = {
      name: "a.txt",
      size: MAX_DECK_FILE_BYTES + 1,
      type: "text/plain",
      text: async () => "",
    };
    await expect(readDeckFile(big)).rejects.toThrow("500 KB");
  });
  it("refuses non-text files", async () => {
    const image = new File(["x"], "deck.png", { type: "image/png" });
    await expect(readDeckFile(image)).rejects.toThrow("plain text");
  });
});
