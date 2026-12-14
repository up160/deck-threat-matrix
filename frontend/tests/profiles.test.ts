import { it, expect } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { BrowserStore } from "../src/services/storage";
import { makeBackup, parseBackup } from "../src/services/backup";
import {
  PROFILE_AXES,
  builtInProfiles,
  clampWeight,
  copyName,
  readStoredProfiles,
  restoreProfile,
  uniqueName,
  upsertProfile,
  validateProfile,
  validateWeights,
  type OpponentProfile,
} from "../src/profiles";
import type { Deck } from "../src/types";
const profile: OpponentProfile = {
  name: "Thursday group",
  description: "Lots of graveyard decks",
  weights: { "Graveyard recursion": 1.15, "Wide token boards": 1.05 },
  tendencies: ["reanimation", "tokens"],
};
const deck: Deck = {
  name: "Answers",
  text: "1 Sol Ring",
  commander: "",
  owner: "",
  notes: "",
  bracket: "B2",
  include_in_comparisons: false,
};
it("keeps weights between 1 and the 1.15 cap", () => {
  expect(clampWeight(2)).toBe(1.15);
  expect(clampWeight(0.5)).toBe(1);
  expect(clampWeight("1.074")).toBe(1.07);
  expect(clampWeight("nonsense")).toBe(1);
  expect(() => validateWeights({ "Graveyard recursion": 1.2 })).toThrow(
    "between 1 and 1.15",
  );
  expect(() => validateWeights({ "Graveyard recursion": 0.9 })).toThrow();
  expect(() => validateWeights({ "Made-up axis": 1.1 })).toThrow("Unknown");
  expect(validateWeights({ "Artifact engines": 1 })).toEqual({});
});
it("validates profile records and protects built-in names", () => {
  expect(validateProfile({ ...profile, name: "  Thursday group " }).name).toBe(
    "Thursday group",
  );
  expect(() => validateProfile({ ...profile, name: "" })).toThrow("name");
  expect(() => validateProfile({ ...profile, name: "x".repeat(61) })).toThrow();
  const builtIn = builtInProfiles()[0];
  expect(builtIn.builtIn).toBe(true);
  expect(() =>
    validateProfile({ ...profile, name: builtIn.name.toUpperCase() }),
  ).toThrow("built-in");
  expect(() =>
    validateProfile({ ...profile, tendencies: Array(13).fill("x") }),
  ).toThrow("12");
  expect(() =>
    validateProfile({ ...profile, description: "x".repeat(501) }),
  ).toThrow();
});
it("built-in profiles only use known axes within the cap", () => {
  for (const p of builtInProfiles())
    for (const [axis, weight] of Object.entries(p.weights)) {
      expect(PROFILE_AXES).toContain(axis);
      expect(weight).toBeGreaterThanOrEqual(1);
      expect(weight).toBeLessThanOrEqual(1.15);
    }
});
it("adds, renames in place and refuses clashing names", () => {
  const other = { ...profile, name: "Friday group" };
  let list = upsertProfile([], profile);
  list = upsertProfile(list, other);
  list = upsertProfile(
    list,
    { ...profile, name: "Thursday crew" },
    profile.name,
  );
  expect(list.map((p) => p.name)).toEqual(["Thursday crew", "Friday group"]);
  expect(list[0].updated).toBeTruthy();
  expect(() =>
    upsertProfile(list, { ...other, name: "thursday CREW" }),
  ).toThrow("already exists");
});
it("finds free names for copies and new profiles", () => {
  expect(copyName("Opponent", ["Opponent"])).toBe("Opponent copy");
  expect(copyName("Opponent", ["Opponent", "opponent copy"])).toBe(
    "Opponent copy 2",
  );
  expect(uniqueName("Playgroup profile", [])).toBe("Playgroup profile");
  expect(uniqueName("Playgroup profile", ["Playgroup profile"])).toBe(
    "Playgroup profile 2",
  );
});
it("drops damaged stored records instead of breaking the library", () => {
  expect(readStoredProfiles(undefined)).toEqual([]);
  expect(
    readStoredProfiles([
      profile,
      { name: 5 },
      { ...profile, name: "THURSDAY GROUP" },
    ]),
  ).toEqual([profile]);
});
it("stores profiles with the library, counting edits as library changes", async () => {
  const factory = new IDBFactory(),
    first = new BrowserStore(factory, "profiles"),
    second = new BrowserStore(factory, "profiles");
  await first.updateProfiles((list) => upsertProfile(list, profile));
  expect((await second.profiles()).map((p) => p.name)).toEqual([profile.name]);
  expect((await second.state()).revision).toBe(1);
  await expect(
    second.updateProfiles((list) => upsertProfile(list, { ...profile })),
  ).rejects.toThrow("already exists");
  expect(await first.profiles()).toHaveLength(1);
  expect((await first.state()).revision).toBe(1);
  await first.updateProfiles((list) => list.filter(() => false));
  expect(await second.profiles()).toEqual([]);
});
it("backs up profiles in version 2 and still imports version 1", async () => {
  const factory = new IDBFactory(),
    source = new BrowserStore(factory, "source"),
    target = new BrowserStore(factory, "target");
  await source.save(deck);
  await source.updateProfiles((list) => upsertProfile(list, profile));
  const snapshot = await source.snapshot();
  const v2 = parseBackup(
    JSON.stringify(makeBackup(snapshot.decks, snapshot.profiles)),
  );
  expect(v2.version).toBe(2);
  expect(v2.profiles?.map((p) => p.name)).toEqual([profile.name]);

  await target.updateProfiles((list) =>
    upsertProfile(list, { ...profile, name: "Kept" }),
  );
  const v1 = parseBackup(
    JSON.stringify({
      ...makeBackup(snapshot.decks),
      version: 1,
      profiles: undefined,
    }),
  );
  expect(v1.version).toBe(1);
  expect(v1.profiles).toBeUndefined();
  await target.replace(v1.decks, v1.profiles);
  expect((await target.profiles()).map((p) => p.name)).toEqual(["Kept"]);
  expect(await target.decks()).toHaveLength(1);

  await target.replace(v2.decks, v2.profiles);
  expect((await target.profiles()).map((p) => p.name)).toEqual([profile.name]);
});
it("rejects version 2 backups with missing or invalid profiles", () => {
  const good = makeBackup([deck], [profile]);
  expect(() =>
    parseBackup(JSON.stringify({ ...good, profiles: undefined })),
  ).toThrow("Unsupported");
  expect(() =>
    parseBackup(
      JSON.stringify({
        ...good,
        profiles: [{ ...profile, weights: { "Graveyard recursion": 3 } }],
      }),
    ),
  ).toThrow("between 1 and 1.15");
  expect(() =>
    parseBackup(JSON.stringify({ ...good, profiles: [profile, profile] })),
  ).toThrow("unique");
});
it("puts a deleted profile back in its old place, never over a newer one", async () => {
  const other = { ...profile, name: "Friday group" };
  const store = new BrowserStore(new IDBFactory(), "profile-undo");
  let list = await store.updateProfiles((l) =>
    upsertProfile(upsertProfile(l, profile), other),
  );
  const deleted = list[0];
  list = await store.updateProfiles((l) =>
    l.filter((p) => p.name !== deleted.name),
  );
  list = await store.updateProfiles((l) => restoreProfile(l, deleted, 0));
  expect(list.map((p) => p.name)).toEqual(["Thursday group", "Friday group"]);
  expect(list[0].updated).toBe(deleted.updated);
  expect(() => restoreProfile(list, deleted, 0)).toThrow("already exists");
  expect(
    restoreProfile([other], { ...profile, name: "Late" }, 99).map(
      (p) => p.name,
    ),
  ).toEqual(["Friday group", "Late"]);
});
