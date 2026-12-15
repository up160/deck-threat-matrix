/**
 * Open every collapsed <details> in `root` so evidence prints in full, and
 * return a function that closes just the ones this call opened.
 */
export function openAllDetails(root: ParentNode): () => void {
  const opened: HTMLDetailsElement[] = [];
  for (const details of root.querySelectorAll("details")) {
    if (!details.open) {
      details.open = true;
      opened.push(details);
    }
  }
  return () => {
    for (const details of opened) details.open = false;
  };
}
