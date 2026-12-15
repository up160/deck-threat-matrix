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
/**
 * Replace a name in the Commander field, which holds partners separated by
 * semicolons. Matches ignoring case and surrounding spaces; other entries and
 * the field itself are left alone when nothing matches.
 */
export function fixCommanderField(
  commander: string,
  from: string,
  to: string,
): string {
  const wanted = from.trim().toLowerCase();
  if (!commander.split(";").some((n) => n.trim().toLowerCase() === wanted))
    return commander;
  return commander
    .split(";")
    .map((n) => (n.trim().toLowerCase() === wanted ? to : n.trim()))
    .join("; ");
}
