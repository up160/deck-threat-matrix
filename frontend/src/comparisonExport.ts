export interface ComparisonRow {
  name: string;
  readiness: number | null;
  confidence: string;
  weakness: string;
}
const HEADERS = [
  "My deck",
  "Readiness",
  "Confidence",
  "Biggest observed weakness",
];
const readiness = (r: ComparisonRow) =>
  r.readiness === null ? "" : r.readiness + "%";
/** Cells that a spreadsheet would read as a formula get a leading apostrophe. */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
  return /[",\r\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
}
export function comparisonCsv(rows: ComparisonRow[]): string {
  const lines = [HEADERS.map(cell).join(",")];
  for (const r of rows)
    lines.push(
      [r.name, readiness(r), r.confidence, r.weakness].map(cell).join(","),
    );
  return lines.join("\r\n") + "\r\n";
}
const md = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\s*\n\s*/g, " ");
export function comparisonMarkdown(rows: ComparisonRow[]): string {
  const lines = [
    "| " + HEADERS.join(" | ") + " |",
    "| --- | ---: | --- | --- |",
  ];
  for (const r of rows)
    lines.push(
      "| " +
        [r.name, readiness(r) || "—", r.confidence, r.weakness]
          .map(md)
          .join(" | ") +
        " |",
    );
  return (
    "Observed coverage rankings, not predicted win rates.\n\n" +
    lines.join("\n") +
    "\n"
  );
}
