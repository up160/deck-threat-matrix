import { it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Notices } from "../src/Notices";
const render = (error: string, message: string) =>
  renderToStaticMarkup(
    createElement(Notices, { error, message, onDismiss: () => undefined }),
  );
it("keeps empty live regions in place so later notices are announced", () => {
  const html = render("", "");
  expect(html).toContain('role="alert"');
  expect(html).toContain('role="status"');
  expect(html).not.toContain("Dismiss");
  expect(html).not.toContain('class="notice"');
});
it("shows errors and messages with a way to dismiss them", () => {
  const html = render(
    "Error: Storage is full",
    "Saved on this device: Answers",
  );
  expect(html).toMatch(
    /role="alert"><div class="error">Error: Storage is full/,
  );
  expect(html).toMatch(
    /role="status"><div class="notice">Saved on this device: Answers/,
  );
  expect(html.match(/Dismiss/g)).toHaveLength(2);
});
