/**
 * Index of the tab a key press should move to, following the ARIA tabs
 * pattern: Left/Right wrap around, Home/End jump to the ends. Other keys
 * return null so the browser keeps its default behaviour.
 */
export function tabKeyTarget(
  key: string,
  index: number,
  count: number,
): number | null {
  if (count < 1) return null;
  if (key === "ArrowRight") return (index + 1) % count;
  if (key === "ArrowLeft") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}
