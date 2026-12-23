import { BrowserStore } from "./storage";
import { validateDeck } from "./backup";
import { parseDraft } from "../draft";
import type { SeenDeck } from "../deckIdentity";
import { fixDeck } from "../fixCardName";
import {
  builtInProfiles,
  restoreProfile,
  upsertProfile,
  validateProfile,
} from "../profiles";
const store = new BrowserStore();
let worker: Worker | undefined;
let nextId = 0;
const pending = new Map<
  number,
  { resolve: (value: unknown) => void; reject: (reason: Error) => void }
>();
/**
 * Runs a job in the worker. Everything that asks Scryfall goes there, so that
 * one client keeps to its limits.
 */
function inWorker(job: Record<string, unknown>): Promise<unknown> {
  if (!worker) {
    worker = new Worker(new URL("./analysisWorker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (event) => {
      const { id, result, error } = event.data;
      const entry = pending.get(id);
      if (!entry) return;
      pending.delete(id);
      if (error) entry.reject(new Error(error));
      else entry.resolve(result);
    };
    worker.onerror = () => {
      for (const entry of pending.values())
        entry.reject(
          new Error(
            "Analysis worker could not run. Reload the page and try again.",
          ),
        );
      pending.clear();
      worker?.terminate();
      worker = undefined;
    };
  }
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker!.postMessage({ ...job, id });
  });
}
// Preserve the existing UI's service contract while removing all HTTP /api calls.
export async function api<T>(
  path: string,
  body?: unknown,
  method?: string,
): Promise<T> {
  const verb = method || (body ? "POST" : "GET");
  let result: unknown;
  if (path === "/profiles" && verb === "GET")
    result = { built_in: builtInProfiles(), user: await store.profiles() };
  else if (path === "/profiles" && verb === "PUT") {
    const { profile, replacing } = (body ?? {}) as {
      profile?: unknown;
      replacing?: unknown;
    };
    const valid = validateProfile(profile);
    result = await store.updateProfiles((list) =>
      upsertProfile(
        list,
        valid,
        typeof replacing === "string" ? replacing : undefined,
      ),
    );
  } else if (path === "/profiles/restore" && verb === "POST") {
    const { profile, index } = (body ?? {}) as {
      profile?: unknown;
      index?: unknown;
    };
    const valid = validateProfile(profile);
    result = await store.updateProfiles((list) =>
      restoreProfile(
        list,
        valid,
        typeof index === "number" ? index : list.length,
      ),
    );
  } else if (path === "/profiles" && verb === "DELETE") {
    const name = String((body as { name?: unknown } | undefined)?.name ?? "");
    result = await store.updateProfiles((list) =>
      list.filter((p) => p.name.toLowerCase() !== name.toLowerCase()),
    );
  } else if (path === "/draft" && verb === "GET")
    result = parseDraft(await store.draft());
  else if (path === "/draft" && verb === "PUT") {
    const draft = parseDraft(body);
    if (!draft) throw new Error("Draft could not be kept on this device.");
    await store.saveDraft(draft);
    result = draft;
  } else if (path === "/decks" && verb === "GET") result = await store.decks();
  else if (path === "/decks" && verb === "POST") {
    const deck = validateDeck(body);
    delete deck.id;
    result = await store.save(deck);
  } else if (path === "/decks/restore" && verb === "POST")
    result = await store.restore(validateDeck(body));
  else if (/^\/decks\/\d+\/comparison$/.test(path) && verb === "PUT") {
    const { include, seen } = body as { include: boolean; seen: SeenDeck };
    result = await store.updateDeck(Number(path.split("/")[2]), seen, (deck) =>
      deck.include_in_comparisons === include
        ? deck
        : { ...deck, include_in_comparisons: include },
    );
  } else if (/^\/decks\/\d+\/card-name$/.test(path) && verb === "PUT") {
    const { seen, from, to } = body as {
      seen: SeenDeck;
      from: string;
      to: string;
    };
    let fixed = false;
    const deck = await store.updateDeck(
      Number(path.split("/")[2]),
      seen,
      (stored) => {
        const next = fixDeck(stored, from, to);
        fixed = next !== stored;
        return fixed
          ? { ...validateDeck(next), updated: new Date().toISOString() }
          : stored;
      },
    );
    result = { deck, fixed };
  } else if (/^\/decks\/\d+$/.test(path)) {
    const id = Number(path.split("/").pop());
    if (!(await store.decks()).some((d) => d.id === id))
      throw new Error("Deck not found");
    if (verb === "DELETE") {
      await store.delete(id);
      result = { deleted: id };
    } else if (verb === "PUT")
      result = await store.save({ ...validateDeck(body), id });
    else throw new Error("Unsupported library operation.");
  } else if (path === "/suggest" && verb === "POST") {
    const name = String((body as { name?: unknown } | undefined)?.name ?? "");
    result = await inWorker({ suggest: name });
  } else if (path === "/analyse" || path === "/analyse-all")
    result = await inWorker({ input: body, all: path === "/analyse-all" });
  else throw new Error("Unknown local application operation.");
  return result as T;
}
