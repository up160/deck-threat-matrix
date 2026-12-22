import type { Deck } from "../types";
import type { CardData, CardStore } from "../analysis/model";
import { readStoredProfiles, type OpponentProfile } from "../profiles";
import { isSameDeck, type SeenDeck } from "../deckIdentity";
const DB_NAME = "deck-threat-matrix";
/** How old a cached card may be before an analysis looks it up again. */
export const CARD_MAX_AGE = 7 * 24 * 3600000;
/** How long a name Scryfall didn't know is remembered. */
const MISS_MAX_AGE = 3600000;
/** A card with the time (ms) it was looked up on Scryfall. */
export type DatedCard = CardData & { captured?: number };
export type LibraryState = {
  revision: number;
  backedUpRevision: number;
  lastExport: string | null;
};
const emptyState: LibraryState = {
  revision: 0,
  backedUpRevision: 0,
  lastExport: null,
};
function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function complete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(tx.error || new Error("Storage transaction was cancelled."));
    tx.onerror = () => reject(tx.error);
  });
}
export class BrowserStore implements CardStore {
  private connection?: Promise<IDBDatabase>;
  constructor(
    private factory: IDBFactory = globalThis.indexedDB,
    private name = DB_NAME,
  ) {}
  private db(): Promise<IDBDatabase> {
    if (!this.factory)
      return Promise.reject(
        new Error(
          "Browser storage is unavailable. Use a normal Safari tab and allow website storage.",
        ),
      );
    if (!this.connection)
      this.connection = new Promise((resolve, reject) => {
        const req = this.factory.open(this.name, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          db.createObjectStore("decks", { keyPath: "id", autoIncrement: true });
          db.createObjectStore("cards", { keyPath: "query" });
          db.createObjectStore("meta");
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => {
            db.close();
            this.connection = undefined;
          };
          resolve(db);
        };
        req.onerror = () => {
          this.connection = undefined;
          reject(
            new Error("Could not open local storage: " + req.error?.message),
          );
        };
        req.onblocked = () => {
          this.connection = undefined;
          reject(
            new Error("Close other Deck Threat Matrix tabs and try again."),
          );
        };
      });
    return this.connection;
  }
  async decks(): Promise<Deck[]> {
    const db = await this.db();
    return (
      (await request(
        db.transaction("decks").objectStore("decks").getAll(),
      )) as Deck[]
    ).sort((a, b) => (b.id || 0) - (a.id || 0));
  }
  async state(): Promise<LibraryState> {
    const db = await this.db();
    return (
      ((await request(
        db.transaction("meta").objectStore("meta").get("library"),
      )) as LibraryState | undefined) ?? { ...emptyState }
    );
  }
  private bump(tx: IDBTransaction) {
    const store = tx.objectStore("meta");
    const req = store.get("library");
    req.onsuccess = () => {
      const state = (req.result as LibraryState | undefined) ?? emptyState;
      store.put({ ...state, revision: state.revision + 1 }, "library");
    };
  }
  async save(deck: Deck): Promise<Deck> {
    const db = await this.db();
    const tx = db.transaction(["decks", "meta"], "readwrite");
    const done = complete(tx);
    const payload = { ...deck, updated: new Date().toISOString() };
    if (payload.id === undefined) delete payload.id;
    const req = tx.objectStore("decks").put(payload);
    this.bump(tx);
    const [id] = await Promise.all([request(req), done]);
    return { ...payload, id: Number(id) };
  }
  /**
   * Reads, changes and writes one saved deck in one transaction, so the change
   * applies to what is stored now, not to a copy the page holds. Refuses when
   * the id has gone or now belongs to a different deck from the one the page
   * saw. Returning the deck as it was writes nothing.
   */
  async updateDeck(
    id: number,
    seen: SeenDeck,
    change: (stored: Deck) => Deck,
  ): Promise<Deck> {
    const db = await this.db();
    const tx = db.transaction(["decks", "meta"], "readwrite");
    const done = complete(tx);
    const decks = tx.objectStore("decks");
    let next: Deck | undefined;
    let failure: unknown;
    const req = decks.get(id);
    req.onsuccess = () => {
      try {
        const stored = req.result as Deck | undefined;
        if (!stored)
          throw new Error(
            `“${seen.name}” is no longer in your library, so nothing was changed.`,
          );
        if (!isSameDeck(seen, stored))
          throw new Error(
            `“${seen.name}” has been replaced by “${stored.name}” in your library, so nothing was changed.`,
          );
        next = change(stored);
        if (next === stored) return;
        decks.put({ ...next, id });
        this.bump(tx);
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    try {
      await done;
    } catch (error) {
      throw failure ?? error;
    }
    return next!;
  }
  async delete(id: number): Promise<void> {
    const db = await this.db();
    const tx = db.transaction(["decks", "meta"], "readwrite");
    const done = complete(tx);
    tx.objectStore("decks").delete(id);
    this.bump(tx);
    await done;
  }
  /** Puts a just-deleted deck back with its id and dates (Undo). */
  async restore(deck: Deck): Promise<Deck> {
    if (deck.id === undefined)
      throw new Error("Only a saved deck can be restored.");
    const db = await this.db();
    const tx = db.transaction(["decks", "meta"], "readwrite");
    const done = complete(tx);
    // add() fails rather than overwrite if the id has been reused meanwhile.
    tx.objectStore("decks").add(deck);
    this.bump(tx);
    try {
      await done;
    } catch {
      throw new Error("This deck could not be restored; it may already exist.");
    }
    return deck;
  }
  async snapshot(): Promise<{
    decks: Deck[];
    profiles: OpponentProfile[];
    state: LibraryState;
  }> {
    const db = await this.db();
    const tx = db.transaction(["decks", "meta"]);
    const [decks, state, profiles] = await Promise.all([
      request(tx.objectStore("decks").getAll()),
      request(tx.objectStore("meta").get("library")),
      request(tx.objectStore("meta").get("profiles")),
    ]);
    return {
      decks: decks as Deck[],
      profiles: readStoredProfiles(profiles),
      state: state ?? { ...emptyState },
    };
  }
  /** User opponent profiles (ADR 0004), kept in the meta store with the library. */
  async profiles(): Promise<OpponentProfile[]> {
    const db = await this.db();
    return readStoredProfiles(
      await request(db.transaction("meta").objectStore("meta").get("profiles")),
    );
  }
  /** Reads, changes and writes the profile list in one transaction; counts as a library change. */
  async updateProfiles(
    change: (current: OpponentProfile[]) => OpponentProfile[],
  ): Promise<OpponentProfile[]> {
    const db = await this.db();
    const tx = db.transaction("meta", "readwrite");
    const done = complete(tx);
    const meta = tx.objectStore("meta");
    let next: OpponentProfile[] = [];
    let failure: unknown;
    const req = meta.get("profiles");
    req.onsuccess = () => {
      try {
        next = change(readStoredProfiles(req.result));
        meta.put(next, "profiles");
        this.bump(tx);
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    try {
      await done;
    } catch (error) {
      throw failure ?? error;
    }
    return next;
  }
  async markExported(revision: number): Promise<void> {
    const db = await this.db();
    const tx = db.transaction("meta", "readwrite");
    const done = complete(tx);
    const meta = tx.objectStore("meta");
    const req = meta.get("library");
    req.onsuccess = () => {
      const state = (req.result as LibraryState | undefined) ?? emptyState;
      meta.put(
        {
          ...state,
          backedUpRevision: revision,
          lastExport: new Date().toISOString(),
        },
        "library",
      );
    };
    await done;
  }
  /** Replaces saved decks, and profiles too when given (version 2 backups). */
  async replace(decks: Deck[], profiles?: OpponentProfile[]): Promise<void> {
    const db = await this.db();
    const tx = db.transaction(["decks", "meta"], "readwrite");
    const done = complete(tx);
    const store = tx.objectStore("decks");
    try {
      store.clear();
      let nextId = Math.max(0, ...decks.map((d) => d.id || 0)) + 1;
      for (const deck of decks) store.put({ ...deck, id: deck.id ?? nextId++ });
      if (profiles) tx.objectStore("meta").put(profiles, "profiles");
      this.bump(tx);
    } catch (error) {
      tx.abort();
      await done.catch(() => undefined);
      throw error;
    }
    await done;
  }
  /** The unsaved-inputs draft. Not part of the library, its revisions or backups. */
  async draft(): Promise<unknown> {
    const db = await this.db();
    return request(db.transaction("meta").objectStore("meta").get("draft"));
  }
  async saveDraft(draft: unknown): Promise<void> {
    const db = await this.db();
    const tx = db.transaction("meta", "readwrite");
    const done = complete(tx);
    tx.objectStore("meta").put(draft, "draft");
    await done;
  }
  /**
   * The cached card, with when it was looked up. One past its maximum age is
   * not a hit, but still comes back, for use when it can't be looked up again.
   */
  async cached(
    name: string,
  ): Promise<{ hit: boolean; card: DatedCard | null }> {
    const db = await this.db();
    const row = await request(
      db.transaction("cards").objectStore("cards").get(name.toLowerCase()),
    );
    if (!row) return { hit: false, card: null };
    // A time in the future means the clock was wrong, so it proves nothing.
    const age = Date.now() - (row.checked ?? row.fetched);
    const within = (limit: number) => age >= 0 && age < limit;
    return row.payload
      ? {
          hit: within(CARD_MAX_AGE),
          card: { ...row.payload, captured: row.fetched },
        }
      : { hit: within(MISS_MAX_AGE), card: null };
  }
  /**
   * Saves a card. One that already has a lookup time keeps it, so data that
   * could not be renewed still shows its age, but isn't due again for a week.
   */
  async cache(name: string, card: DatedCard | null): Promise<void> {
    const db = await this.db();
    const tx = db.transaction("cards", "readwrite");
    const done = complete(tx);
    tx.objectStore("cards").put({
      query: name.toLowerCase(),
      payload: card,
      fetched: card?.captured ?? Date.now(),
      checked: Date.now(),
    });
    await done;
  }
}
