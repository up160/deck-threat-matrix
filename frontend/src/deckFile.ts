export const MAX_DECK_FILE_BYTES = 500_000;
const textTypes = /\.(txt|dec|dek|text|csv)$/i;
/** Read a dropped or chosen deck file, refusing anything too big or not text. */
export async function readDeckFile(file: {
  name: string;
  size: number;
  type: string;
  text(): Promise<string>;
}): Promise<string> {
  if (file.size > MAX_DECK_FILE_BYTES)
    throw new Error("Please use a text file smaller than 500 KB.");
  if (file.type && !file.type.startsWith("text/") && !textTypes.test(file.name))
    throw new Error("Please use a plain text deck list (.txt).");
  return file.text();
}
