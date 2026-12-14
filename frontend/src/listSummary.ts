import { parseDeck } from "./analysis/parser";
/**
 * Card count shown under a deck list. Uses the analysis parser so the number
 * matches the "cards supplied" the report will use: quantities are summed,
 * a commander is counted once and sideboard/maybeboard lines are left out.
 */
export function listSummary(text: string, commander = ""): string {
  if (!text.trim() && !commander.trim()) return "No cards yet";
  const parsed = parseDeck(text, commander);
  let cards = 0;
  for (const quantity of parsed.cards.values()) cards += quantity;
  const size =
    cards === 100
      ? "full 100-card list"
      : cards < 100
        ? "partial list"
        : "oversized list";
  const parts = [`${cards} card${cards === 1 ? "" : "s"}`, size];
  if (parsed.commanders.length)
    parts.push(
      parsed.commanders.length === 1
        ? "commander included"
        : `${parsed.commanders.length} commanders included`,
    );
  else parts.push("no commander identified");
  if (parsed.excluded.length)
    parts.push(`${parsed.excluded.length} sideboard/maybeboard excluded`);
  return parts.join(" · ");
}
