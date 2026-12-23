import type { CardData, CardProvider, CardStore } from "../analysis/model";
import type { DatedCard } from "./storage";
/** How long to use old cached cards as they are after a lookup fails. */
const REFRESH_PAUSE = 5 * 60000;
/** How long (ms) to wait for an answer: less when saved cards can stand in. */
const PATIENCE = 20000,
  PATIENCE_WITH_SAVED = 8000;
/**
 * Least time (ms) from the start of one request to the start of the next, from
 * https://scryfall.com/docs/api/rate-limits: two a second for looking cards up,
 * ten a second for anything not listed there, such as autocomplete.
 */
const LOOKUP_GAP = 500,
  OTHER_GAP = 100;
export class CardServiceError extends Error {}
export function normalise(raw: Record<string, unknown>): CardData {
  return {
    id: raw.id as string,
    oracle_id: raw.oracle_id as string,
    name: String(raw.name),
    oracle_text: String(raw.oracle_text ?? ""),
    mana_cost: String(raw.mana_cost ?? ""),
    cmc: Number(raw.cmc ?? 0),
    colors: (raw.colors ?? []) as string[],
    color_identity: (raw.color_identity ?? []) as string[],
    type_line: String(raw.type_line ?? ""),
    keywords: (raw.keywords ?? []) as string[],
    legalities: (raw.legalities ?? {}) as CardData["legalities"],
    prices: (raw.prices ?? {}) as CardData["prices"],
    card_faces: (raw.card_faces ?? []) as CardData["card_faces"],
    reserved: raw.reserved as boolean,
    layout: String(raw.layout ?? ""),
    scryfall_uri: String(raw.scryfall_uri ?? ""),
    game_changer: raw.game_changer as boolean,
  };
}
export const nameKey = (name: string) =>
  name.toLowerCase().replaceAll("’", "'").replaceAll("æ", "ae").trim();
const goesBy = (card: CardData, name: string) =>
  [card.name, ...card.card_faces.map((f) => f.name)]
    .map(nameKey)
    .includes(nameKey(name));
/**
 * The name to ask Scryfall for. An old cached card found through a misspelling
 * is asked for by its own name, which Scryfall is sure to know.
 */
const lookupName = (name: string, old: CardData | null) =>
  old && !goesBy(old, name) ? old.name : name;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
export class ScryfallClient implements CardProvider {
  private cooldownUntil = 0;
  /** Settles when the next request may start. */
  private turn: Promise<unknown> = Promise.resolve();
  private refreshPausedUntil = 0;
  /**
   * The card cache. For a few minutes after a failed lookup, a card that is due
   * a new one counts as a hit, so the analysis goes on with the copy it has and
   * doesn't ask again for every card.
   */
  store: CardStore;
  constructor(
    cards: CardStore,
    private fetcher: typeof fetch = globalThis.fetch.bind(globalThis),
  ) {
    this.store = {
      cached: async (name) => {
        const found = await cards.cached(name);
        return found.card && Date.now() < this.refreshPausedUntil
          ? { hit: true, card: found.card }
          : found;
      },
      cache: (name, card) => cards.cache(name, card),
    };
  }
  /** The error for a failed lookup; also pauses refreshing of old cards. */
  private failed(message: string): CardServiceError {
    this.refreshPausedUntil = Date.now() + REFRESH_PAUSE;
    return new CardServiceError(message);
  }
  /**
   * Runs one request at a time, in the order asked for. The next waits until
   * this one has finished and its gap has passed.
   */
  private inTurn<T>(gap: number, send: () => Promise<T>): Promise<T> {
    const result = this.turn.then(send);
    this.turn = this.turn.then(() => Promise.allSettled([result, sleep(gap)]));
    return result;
  }
  private async request(
    method: string,
    endpoint: string,
    body?: unknown,
    patience = PATIENCE,
  ): Promise<{ status: number; text: string }> {
    const gap = endpoint.startsWith("/cards/autocomplete")
      ? OTHER_GAP
      : LOOKUP_GAP;
    for (let attempt = 0; attempt < 3; attempt++) {
      const answer = await this.inTurn(gap, () =>
        this.send(method, endpoint, body, patience),
      );
      if (answer.status < 500) return answer;
      await sleep((1 + attempt) * 1000);
    }
    throw this.failed(
      "Scryfall is temporarily unavailable; this is not an unknown-card result.",
    );
  }
  /** Sends one request and reads the whole answer, unless told to wait. */
  private async send(
    method: string,
    endpoint: string,
    body: unknown,
    patience: number,
  ): Promise<{ status: number; text: string }> {
    // Checked here because the refusal may have come while this one waited.
    const left = Math.ceil((this.cooldownUntil - Date.now()) / 1000);
    if (left > 0)
      throw this.failed(
        `Scryfall rate limit cooldown is active. Try again in ${left} ${left === 1 ? "second" : "seconds"}; cached cards still work.`,
      );
    let response: Response, text: string;
    const controller = new AbortController();
    // Left running after the headers arrive, so it also covers the body.
    const timeout = setTimeout(() => controller.abort(), patience);
    try {
      response = await this.fetcher("https://api.scryfall.com" + endpoint, {
        method,
        headers: {
          Accept: "application/json",
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      });
      // A refusal counts even if the rest of it never arrives.
      text = response.status === 429 ? "" : await response.text();
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw this.failed(
        `Scryfall could not be reached (${detail}); cached cards still work.`,
      );
    } finally {
      clearTimeout(timeout);
    }
    if (response.status === 429) {
      const header = response.headers.get("Retry-After");
      const seconds =
        header && Number.isFinite(Number(header))
          ? Number(header)
          : header
            ? Math.max(0, (Date.parse(header) - Date.now()) / 1000)
            : 60;
      const delay = Math.max(30, Number.isFinite(seconds) ? seconds : 60);
      this.cooldownUntil = Date.now() + delay * 1000;
      throw this.failed(
        `Scryfall rate limited this lookup. Wait at least ${Math.ceil(delay)} seconds before retrying; cached cards still work.`,
      );
    }
    return { status: response.status, text };
  }
  /**
   * Looks up the names that aren't cached and those whose cached card is due a
   * new look. Fails only if a name with no cached card at all is left without
   * one; otherwise the older copies are used.
   */
  async prefetch(names: string[]): Promise<void> {
    const missing: string[] = [],
      old: string[] = [];
    const askFor = new Map<string, string>();
    for (const name of new Set(names)) {
      const { hit, card } = await this.store.cached(name);
      if (hit) continue;
      (card ? old : missing).push(name);
      askFor.set(name, lookupName(name, card));
    }
    const wanted = [...missing, ...old];
    for (let offset = 0; offset < wanted.length; offset += 75) {
      try {
        await this.fetchBatch(
          wanted.slice(offset, offset + 75),
          askFor,
          offset < missing.length ? PATIENCE : PATIENCE_WITH_SAVED,
        );
      } catch (error) {
        if (!(error instanceof CardServiceError) || offset < missing.length)
          throw error;
        return;
      }
    }
  }
  private async fetchBatch(
    batch: string[],
    askFor: Map<string, string>,
    patience: number,
  ): Promise<void> {
    const response = await this.request(
      "POST",
      "/cards/collection",
      {
        identifiers: [...new Set(batch.map((name) => askFor.get(name)!))].map(
          (name) => ({ name }),
        ),
      },
      patience,
    );
    if (response.status !== 200)
      throw this.failed(
        `Scryfall collection lookup returned HTTP ${response.status}; cached cards still work.`,
      );
    let data: { data?: Record<string, unknown>[] };
    try {
      data = JSON.parse(response.text);
    } catch {
      throw this.failed(
        "Scryfall returned unreadable data; cached cards still work.",
      );
    }
    for (const raw of data.data || []) {
      const card = normalise(raw);
      await this.store.cache(card.name, card);
      for (const name of batch)
        if (goesBy(card, askFor.get(name)!)) await this.store.cache(name, card);
    }
  }
  /**
   * Card names that might be what an unresolved name meant, from Scryfall's
   * autocomplete. Only called when the user asks, so nothing extra is sent
   * automatically. Retries with a shorter prefix when the full name finds
   * nothing: fewer trailing words, or a shorter prefix of a one-word name.
   */
  async suggest(name: string): Promise<string[]> {
    const trimmed = name.trim();
    if (trimmed.length < 2) return [];
    const queries = [trimmed];
    const words = trimmed.split(/\s+/);
    if (words.length === 1) {
      const prefix = trimmed.slice(
        0,
        Math.max(4, Math.ceil(trimmed.length * 0.6)),
      );
      if (prefix.length < trimmed.length) queries.push(prefix);
    } else
      for (let n = words.length - 1; n >= Math.max(1, words.length - 2); n--) {
        const shorter = words.slice(0, n).join(" ");
        if (shorter.length >= 4) queries.push(shorter);
      }
    for (const q of queries) {
      const response = await this.request(
        "GET",
        "/cards/autocomplete?" + new URLSearchParams({ q }),
      );
      if (response.status !== 200) continue;
      let data: unknown;
      try {
        data = JSON.parse(response.text);
      } catch {
        throw new CardServiceError("Scryfall returned unreadable data.");
      }
      const names = (data as { data?: unknown }).data;
      if (Array.isArray(names) && names.length)
        return names
          .filter((n): n is string => typeof n === "string")
          .slice(0, 5);
    }
    return [];
  }
  async resolve(name: string): Promise<[CardData | null, string]> {
    const { hit, card: old } = await this.store.cached(name);
    const fromCache =
      old && !goesBy(old, name) ? "cached normalisation" : "cache";
    if (hit) return [old, fromCache];
    try {
      const [card, mode] = await (old
        ? this.lookUp(lookupName(name, old), ["exact"], PATIENCE_WITH_SAVED)
        : this.lookUp(name, ["exact", "fuzzy"], PATIENCE));
      if (old && !card) {
        // Scryfall no longer finds it. Keep the old data, with its own date,
        // rather than take a similar name, and don't ask again for a while.
        await this.store.cache(name, old);
        return [old, fromCache];
      }
      await this.store.cache(name, card);
      if (card) await this.store.cache(card.name, card);
      return [card, old ? fromCache : mode];
    } catch (error) {
      if (!old || !(error instanceof CardServiceError)) throw error;
      return [old, fromCache];
    }
  }
  private async lookUp(
    name: string,
    modes: string[],
    patience: number,
  ): Promise<[CardData | null, string]> {
    for (const mode of modes) {
      const response = await this.request(
        "GET",
        "/cards/named?" + new URLSearchParams({ [mode]: name }),
        undefined,
        patience,
      );
      if (response.status === 404) continue;
      if (response.status !== 200)
        throw this.failed(
          `Scryfall returned HTTP ${response.status}; this is not an unknown-card result.`,
        );
      try {
        const card: DatedCard = {
          ...normalise(JSON.parse(response.text)),
          captured: Date.now(),
        };
        return [card, mode];
      } catch {
        throw this.failed(
          "Scryfall returned unreadable data; cached cards still work.",
        );
      }
    }
    return [null, "unmatched or ambiguous"];
  }
}
