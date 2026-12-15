/** Lower-case, hyphenated, ASCII-only fragment safe for a file name. */
function slug(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}
/** e.g. deck-threat-atraxa-vs-my-deck.md; falls back to the generic name. */
export function reportFilename(
  opponent: string,
  mine: string,
  extension: "md" | "json",
): string {
  const parts = [slug(opponent), slug(mine)].filter(Boolean);
  const middle = parts.length === 2 ? parts[0] + "-vs-" + parts[1] : parts[0];
  return ["deck-threat", middle || "report"].join("-") + "." + extension;
}
