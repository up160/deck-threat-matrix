type Revealable = {
  focus(options?: FocusOptions): void;
  scrollIntoView(options?: ScrollIntoViewOptions): void;
};
/**
 * Bring fresh results into view and move keyboard and screen reader focus to
 * their heading. Scrolling is instant when the user prefers reduced motion.
 */
export function revealResults(
  heading: Revealable | null,
  reducedMotion: boolean,
): boolean {
  if (!heading) return false;
  heading.scrollIntoView({
    behavior: reducedMotion ? "auto" : "smooth",
    block: "start",
  });
  heading.focus({ preventScroll: true });
  return true;
}
