import { axes, profiles as config } from "./analysis/matchup";
import { scoring } from "./analysis/scorer";
/** An opponent profile (ADR 0004). Built-ins come from profiles.json and are read-only. */
export type OpponentProfile = {
  name: string;
  description: string;
  weights: Record<string, number>;
  tendencies: string[];
  updated?: string;
  builtIn?: boolean;
};
export const PROFILE_MIN = 1;
export const PROFILE_MAX = scoring.matchup.profile_max;
export const PROFILE_AXES = Object.keys(axes);
const MAX_PROFILES = 50;
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
/** Profiles only ever raise an evidenced threat's weight, never above the cap. */
export function clampWeight(value: unknown): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return PROFILE_MIN;
  return (
    Math.round(Math.min(PROFILE_MAX, Math.max(PROFILE_MIN, number)) * 100) / 100
  );
}
export function builtInProfiles(): OpponentProfile[] {
  return Object.entries(
    config.opponents as Record<
      string,
      {
        description: string;
        weights: Record<string, number>;
        tendencies: string[];
      }
    >,
  ).map(([name, p]) => ({
    name,
    description: p.description,
    weights: { ...p.weights },
    tendencies: [...p.tendencies],
    builtIn: true,
  }));
}
const builtInNames = () => builtInProfiles().map((p) => p.name.toLowerCase());
/** Checks weights supplied with an analysis or a stored profile. */
export function validateWeights(value: unknown): Record<string, number> {
  if (!record(value)) throw new Error("Profile weights must be an object.");
  const weights: Record<string, number> = {};
  for (const [axis, weight] of Object.entries(value)) {
    if (!PROFILE_AXES.includes(axis))
      throw new Error(`Unknown threat axis in profile: ${axis}.`);
    if (
      typeof weight !== "number" ||
      !Number.isFinite(weight) ||
      weight < PROFILE_MIN ||
      weight > PROFILE_MAX
    )
      throw new Error(
        `${axis} weight must be between ${PROFILE_MIN} and ${PROFILE_MAX}.`,
      );
    if (weight > PROFILE_MIN) weights[axis] = weight;
  }
  return weights;
}
export function validateProfile(value: unknown): OpponentProfile {
  if (!record(value)) throw new Error("Each profile must be an object.");
  const name = typeof value.name === "string" ? value.name.trim() : "";
  if (!name || name.length > 60)
    throw new Error("Profile name must be 1 to 60 characters.");
  if (builtInNames().includes(name.toLowerCase()))
    throw new Error(`“${name}” is a built-in profile name; choose another.`);
  if (typeof value.description !== "string" || value.description.length > 500)
    throw new Error("Profile description must be text up to 500 characters.");
  if (
    !Array.isArray(value.tendencies) ||
    value.tendencies.length > 12 ||
    value.tendencies.some((t) => typeof t !== "string" || t.length > 60)
  )
    throw new Error("Use up to 12 tendencies of up to 60 characters each.");
  if (
    value.updated !== undefined &&
    (typeof value.updated !== "string" ||
      !Number.isFinite(Date.parse(value.updated)))
  )
    throw new Error("Invalid profile updated date.");
  return {
    name,
    description: value.description,
    weights: validateWeights(value.weights),
    tendencies: (value.tendencies as string[])
      .map((t) => t.trim())
      .filter(Boolean),
    ...(value.updated ? { updated: value.updated as string } : {}),
  };
}
/** Validates a whole list: every profile valid, names unique ignoring case. */
export function validateProfiles(value: unknown): OpponentProfile[] {
  if (!Array.isArray(value) || value.length > MAX_PROFILES)
    throw new Error(`Profiles must be a list of up to ${MAX_PROFILES}.`);
  const list = value.map(validateProfile);
  const names = list.map((p) => p.name.toLowerCase());
  if (new Set(names).size !== names.length)
    throw new Error("Profile names must be unique.");
  return list;
}
/** Stored profiles, skipping any record that no longer validates. */
export function readStoredProfiles(value: unknown): OpponentProfile[] {
  if (!Array.isArray(value)) return [];
  const list: OpponentProfile[] = [];
  for (const item of value.slice(0, MAX_PROFILES)) {
    try {
      const profile = validateProfile(item);
      if (
        !list.some((p) => p.name.toLowerCase() === profile.name.toLowerCase())
      )
        list.push(profile);
    } catch {
      // A damaged record is dropped rather than breaking the library.
    }
  }
  return list;
}
/**
 * Adds a new profile, or replaces the one named `replacing` (which may also
 * rename it, keeping its place in the list). A new name may not clash.
 */
export function upsertProfile(
  list: OpponentProfile[],
  profile: OpponentProfile,
  replacing?: string,
): OpponentProfile[] {
  const key = replacing?.toLowerCase();
  const rest = list.filter((p) => p.name.toLowerCase() !== key);
  if (rest.some((p) => p.name.toLowerCase() === profile.name.toLowerCase()))
    throw new Error(`A profile called “${profile.name}” already exists.`);
  const saved = validateProfile({
    ...profile,
    updated: new Date().toISOString(),
  });
  const index = list.findIndex((p) => p.name.toLowerCase() === key);
  const next = [...rest];
  next.splice(index < 0 ? next.length : index, 0, saved);
  return validateProfiles(next);
}
/** A free name based on `base`: "Base", then "Base 2", "Base 3", … */
export function uniqueName(base: string, taken: string[]): string {
  const used = taken.map((t) => t.toLowerCase());
  const root = base.trim().slice(0, 56);
  if (!used.includes(root.toLowerCase())) return root;
  for (let n = 2; ; n++)
    if (!used.includes(`${root} ${n}`.toLowerCase())) return `${root} ${n}`;
}
/** A free name for a duplicate: "Name copy", then "Name copy 2", … */
export function copyName(name: string, taken: string[]): string {
  return uniqueName(name.trim().slice(0, 50) + " copy", taken);
}
/** Puts a just-deleted profile back at its old position (Undo). */
export function restoreProfile(
  list: OpponentProfile[],
  profile: OpponentProfile,
  index: number,
): OpponentProfile[] {
  const restored = validateProfile(profile);
  if (list.some((p) => p.name.toLowerCase() === restored.name.toLowerCase()))
    throw new Error(`A profile called “${restored.name}” already exists.`);
  const next = [...list];
  next.splice(
    Number.isSafeInteger(index)
      ? Math.max(0, Math.min(index, next.length))
      : next.length,
    0,
    restored,
  );
  return validateProfiles(next);
}
