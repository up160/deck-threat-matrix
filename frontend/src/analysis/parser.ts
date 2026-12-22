import { nameKey } from "../services/scryfall";
export type ParsedDeck = {
  cards: Map<string, number>;
  commanders: string[];
  /** Other ways the deck writes a commander, by its name in `cards`. */
  spellings: Map<string, string[]>;
  excluded: string[];
  warnings: string[];
};
export function cleanLine(line: string): [string, number] {
  const match = line
    .trim()
    .replace(/^\uFEFF/, "")
    .match(/^(\d+)\s*[x\u00d7]?\s+(.+)$/i);
  const trailing = match
    ? null
    : line.trim().match(/^(.+?)\s+[x\u00d7]\s*(\d+)$/i);
  const quantity = match
    ? Number(match[1])
    : trailing
      ? Number(trailing[2])
      : 1;
  const name = (match ? match[2] : trailing ? trailing[1] : line.trim())
    .replace(
      /\s+(?:\([A-Za-z0-9]{2,8}\)|\[[A-Za-z0-9]{2,8}\])(?:\s+[A-Za-z0-9★-]+)?(?:\s+.*)?$/,
      "",
    )
    .replace(/\s+(?:\*[^*]*\*|#.*|!.*|\[foil\]|\(foil\))\s*$/i, "")
    .replace(/\s+\^[^^]*\^\s*$/, "")
    .trim();
  return [name, quantity];
}
/** The names of a card's faces, ignoring case, accents and apostrophe style. */
function faces(name: string): string[] {
  const plain = name
    .replace(/[‘ʼ´`]/g, "'")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return nameKey(plain).split(/\s*\/{1,2}\s*/);
}
/**
 * Whether two spellings are the same card name. One face stands for the whole
 * card, so "Esika, God of the Tree" matches its full double-faced name.
 */
export function sameCard(a: string, b: string): boolean {
  const [short, long] = [faces(a), faces(b)].sort(
    (x, y) => x.length - y.length,
  );
  return short.length === 1
    ? long.includes(short[0])
    : short.join("//") === long.join("//");
}
export function parseDeck(text: string, commander = ""): ParsedDeck {
  const result: ParsedDeck = {
    cards: new Map(),
    commanders: [],
    spellings: new Map(),
    excluded: [],
    warnings: [],
  };
  let section = "main";
  let afterBlank = false;
  // Type headings met straight after excluded cards: part of that section, or
  // the rest of the deck with its blank line missing?
  const unclear: string[] = [];
  let excludedBefore = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const blankAbove = afterBlank;
    afterBlank = !line;
    if (!line) {
      if (section === "commander" && result.commanders.length) section = "main";
      if (section === "meta") section = "main";
      continue;
    }
    const heading = line
      .replace(/[[\]#:/]/g, "")
      .trim()
      .toLowerCase();
    if (
      /^(commander|commanders|deck|mainboard|main deck|sideboard|maybeboard|considering|companion)(?:\s*\(\d+\))?$/.test(
        heading,
      )
    ) {
      section = heading.startsWith("commander")
        ? "commander"
        : /^(deck|main)/.test(heading)
          ? "main"
          : "excluded";
      excludedBefore = result.excluded.length;
      continue;
    }
    if (line.startsWith("#") || line.startsWith("//")) continue;
    if (/^about$/i.test(line)) {
      section = "meta";
      continue;
    }
    if (section === "meta") continue;
    const inline = line.match(/^commanders?\s*:\s*(.+)$/i);
    if (inline) {
      for (const part of inline[1].split(";")) {
        const [name] = cleanLine(part);
        if (!name) continue;
        if (!result.commanders.includes(name)) result.commanders.push(name);
        result.cards.set(name, 1);
      }
      continue;
    }
    if (/^total\s*:/i.test(line)) continue;
    if (
      /^(?:creatures?|instants?|sorcer(?:y|ies)|artifacts?|enchantments?|planeswalkers?|lands?|battles?|other|spells?)\s*\(\d+\)$/i.test(
        line,
      )
    ) {
      if (section === "commander" || blankAbove) section = "main";
      else if (
        section === "excluded" &&
        result.excluded.length > excludedBefore
      )
        unclear.push(`“${line}”`);
      continue;
    }
    if (section === "excluded" || line.toUpperCase().startsWith("SB:")) {
      result.excluded.push(line);
      continue;
    }
    const marked = /\s+\*CMDR\*/i.test(line);
    const [name, initialQuantity] = cleanLine(line);
    let quantity = initialQuantity;
    if (!name || quantity < 1 || quantity > 250) {
      result.warnings.push("Ignored invalid entry: " + line);
      continue;
    }
    if (section === "commander" || marked) {
      if (!result.commanders.includes(name)) result.commanders.push(name);
      quantity = 1;
    }
    result.cards.set(name, (result.cards.get(name) || 0) + quantity);
  }
  if (commander.trim())
    result.commanders = commander
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
  // A commander counts once, however often and however its name is written.
  const commanders = new Set<string>();
  for (const name of result.commanders) {
    const [listed = name, ...repeats] = [...result.cards.keys()].filter((n) =>
      sameCard(n, name),
    );
    for (const repeat of repeats) result.cards.delete(repeat);
    result.cards.set(listed, 1);
    commanders.add(listed);
    const others = [...repeats, name].filter((n) => n !== listed);
    if (others.length)
      result.spellings.set(listed, [
        ...new Set([...(result.spellings.get(listed) ?? []), ...others]),
      ]);
  }
  result.commanders = [...commanders];
  // A full list without those cards means they really were in the sideboard.
  const supplied = [...result.cards.values()].reduce((a, b) => a + b, 0);
  if (unclear.length && supplied !== 100)
    result.warnings.push(
      `The cards under ${unclear.join(", ")} were left out because they follow a sideboard or maybeboard with no blank line between. If they belong in the deck, add a blank line above the heading.`,
    );
  return result;
}
