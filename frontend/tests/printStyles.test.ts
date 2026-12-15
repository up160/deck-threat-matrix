import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");
const css = read("../src/print.css");
const app = read("../src/main.tsx");
const components = [
  "main",
  "Notices",
  "LibraryTools",
  "MatchupOverview",
  "ProfileEditor",
]
  .map((name) => read(`../src/${name}.tsx`))
  .join("\n");

/** Selectors in the first rule of the print block that is set to display: none. */
const hidden = (() => {
  const match = css.match(
    /((?:[^{}]+,\s*)+[^{},]+)\{\s*display:\s*none\s*!important/,
  );
  return (match?.[1] ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
})();

describe("print stylesheet", () => {
  it("is loaded by the app and scoped to print", () => {
    expect(app).toContain('import "./print.css";');
    expect(css.trimStart().startsWith("@media print {")).toBe(true);
  });

  it("hides the screen-only controls", () => {
    for (const selector of [
      "header",
      "footer",
      ".input-fieldset",
      ".analyse-bar",
      ".export-buttons",
      ".tabs",
      ".swap-decks",
    ])
      expect(hidden).toContain(selector);
  });

  it("only hides classes the app still renders", () => {
    for (const selector of hidden.filter((s) => s.startsWith("."))) {
      const name = selector.slice(1);
      expect(components, `class ${name} is not used in any component`).toMatch(
        new RegExp(`className="[^"]*\\b${name}\\b`),
      );
    }
  });

  it("prints on white and avoids splitting evidence", () => {
    expect(css).toContain("background: #fff !important");
    expect(css).toMatch(/\.evidence-card[\s\S]*break-inside:\s*avoid/);
  });
});
