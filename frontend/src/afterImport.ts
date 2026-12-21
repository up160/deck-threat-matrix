/**
 * Brings the page in line with a library an import has just replaced. The
 * pending Undo and both panels belong to the old library, whose ids the new one
 * reuses, so they go before the reload, which can wait or fail.
 */
export async function afterImport(page: {
  clearNotice: () => void;
  clearPanels: () => void;
  reload: () => Promise<void>;
}): Promise<void> {
  page.clearNotice();
  page.clearPanels();
  await page.reload();
}
