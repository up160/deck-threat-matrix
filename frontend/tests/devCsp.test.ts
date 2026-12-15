import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { relaxCspForDev } from "../src/devCsp";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

describe("relaxCspForDev", () => {
  it("leaves the production policy strict", () => {
    expect(html).toContain("style-src 'self';");
    expect(html).toContain("script-src 'self';");
    expect(html).not.toContain("unsafe-inline");
  });

  it("allows inline styles, inline scripts and HMR only in the dev copy", () => {
    const dev = relaxCspForDev(html);
    expect(dev).toContain("style-src 'self' 'unsafe-inline'");
    expect(dev).toContain("script-src 'self' 'unsafe-inline'");
    expect(dev).toContain("ws://127.0.0.1:*");
    expect(dev).toContain("object-src 'none'");
  });
});
