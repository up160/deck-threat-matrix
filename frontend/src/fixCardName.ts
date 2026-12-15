import { cleanLine } from "./analysis/parser";
/**
 * Replace an unresolved card name in a pasted list, keeping each line's
 * quantity, set code and other decoration. Matches on the name the parser
 * extracts, ignoring case; returns the text unchanged when nothing matches.
 */
export function fixCardName(text: string, from: string, to: string): string {
  const wanted = from.trim().toLowerCase();
  return text
    .split("\n")
    .map((line) => {
      if (cleanLine(line)[0].toLowerCase() !== wanted) return line;
      const at = line.toLowerCase().indexOf(wanted);
      return at < 0
        ? line
        : line.slice(0, at) + to + line.slice(at + wanted.length);
    })
    .join("\n");
}
