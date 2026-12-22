import { cleanLine, sameCard } from "./analysis/parser";
import type { Deck } from "./types";
/** One entry of a list with its card name swapped, or as it was if it holds another card. */
function fixEntry(entry: string, from: string, to: string): string {
  const [name] = cleanLine(entry);
  if (!name || !sameCard(name, from)) return entry;
  // Look after the quantity, so the x in "1x" is never taken for the name.
  const quantity = entry.match(/^[\s\uFEFF]*(?:\d+\s*[x\u00d7]?\s+)?/i)![0];
  const at = entry.indexOf(name, quantity.length);
  return at < 0
    ? entry
    : entry.slice(0, at) + to + entry.slice(at + name.length);
}
/**
 * Replace an unresolved card name in a pasted list, keeping each line's
 * "Commander:" or "SB:" label, quantity, set code and other decoration.
 * Matches on the names the parser reads, by the parser's own rule for one
 * card; returns the text unchanged when nothing matches.
 */
export function fixCardName(text: string, from: string, to: string): string {
  return text
    .split("\n")
    .map((line) => {
      const label = line.match(/^\s*(?:commanders?\s*|SB):/i)?.[0] ?? "";
      const entries = line.slice(label.length);
      return /^\s*c/i.test(label)
        ? label +
            entries
              .split(";")
              .map((entry) => fixEntry(entry, from, to))
              .join(";")
        : label + fixEntry(entries, from, to);
    })
    .join("\n");
}
/**
 * Replace a name in the Commander field, which holds partners separated by
 * semicolons. Other entries, and the field itself when nothing matches, are
 * left alone.
 */
export function fixCommanderField(
  commander: string,
  from: string,
  to: string,
): string {
  const names = commander.split(";").map((n) => n.trim());
  if (!names.some((n) => sameCard(n, from))) return commander;
  return names.map((n) => (sameCard(n, from) ? to : n)).join("; ");
}
/** The deck with a name fixed in its list and Commander field; the same object when neither held it. */
export function fixDeck<T extends Pick<Deck, "text" | "commander">>(
  deck: T,
  from: string,
  to: string,
): T {
  const text = fixCardName(deck.text, from, to);
  const commander = fixCommanderField(deck.commander, from, to);
  return text === deck.text && commander === deck.commander
    ? deck
    : { ...deck, text, commander };
}
/** What to tell the player: success only when something changed. */
export function fixMessage(
  from: string,
  to: string,
  place: string,
  changed: boolean,
): string {
  return changed
    ? `Replaced “${from}” with “${to}” in ${place}.`
    : `“${from}” wasn't found in ${place}, so nothing was changed. Edit the line yourself, then analyse again.`;
}
