# ADR 0004: Editable opponent profiles stored with the device library

**Status:** Accepted by the owner on 14 December 2026
**Date:** 14 December 2026
**Decider:** Owner
**Builds on:** ADR 0003 (browser-local storage and backups). ADR 0002 is unchanged.

## Context
The approved spec promises an "optional editable Opponent profile" that only increases weights for threats evidenced in the supplied list. In the original Mac app a profile was edited by changing `profiles.json` on disk. The browser app (ADR 0003) bundles that file read-only, so phone and iPad users get one fixed profile, called "Opponent", and cannot edit it.

Editing in the app means storing new user records on the device. It also means deciding whether library backups carry those records and how imports treat them. That is a data-model and backup-format decision, which is costly to reverse once backups exist in people's Files folders.

Constraints:
- Analysis must stay deterministic. Shared configuration JSON stays authoritative for built-in rules and Python parity.
- A profile may only raise an evidenced threat axis's weight. The ceiling is the existing `profile_max` (1.15), and no weight may fall below 1.
- Storage is IndexedDB per device, with no accounts, sync or network calls. Imports are previewed, then replace the library atomically, and failures are never reported as saves.
- iOS Safari blocks IndexedDB version upgrades while another tab holds the database open.

## Decision
1. **Records.** A user profile has a `name` (1–60 characters, unique, and different from any built-in name) and a `description` of up to 500 characters. It has `weights`: a map from the known matchup axes to numbers between 1.00 and 1.15, with unknown axes rejected. It also has `tendencies`: up to 12 display-only strings of up to 60 characters. Records carry an `updated` timestamp.
2. **Storage.** Profiles are kept as one validated array under the `profiles` key of the existing `meta` object store. There is no database version upgrade. Saving, renaming or deleting a profile happens in a single transaction and bumps the library revision, so "changes since export" covers profiles too.
3. **Built-in profiles.** Profiles from `profiles.json` stay read-only and are listed first. The UI offers "Duplicate to edit" rather than in-place edits, so parity fixtures and the Python reference are unaffected.
4. **Analysis.** The main thread sends the selected profile's validated weights with the analysis request. The worker re-validates them. `compare()` clamps every multiplier to the range from 1 to `profile_max`. The report records the profile name and the weights used, so exported report JSON explains itself. Profiles never leave the device; Scryfall still receives only card names.
5. **Backups.** The library export moves to **version 2**: `{ format, version: 2, exported_at, decks, profiles }`. Import accepts version 1 and version 2. A version 2 import previews deck and profile counts, then replaces decks and profiles together in one transaction. A version 1 import replaces decks and leaves existing profiles untouched, because it carries none. Export always writes version 2.
6. **Selection.** Saved decks do not reference profiles. The analysis bar's profile selector lists built-in and user profiles. If the selected profile is deleted, the selection falls back to "No profile". The same applies to an unsaved draft, if #13 is accepted.

## Options considered

| Option | Complexity | Reversibility | Verdict |
|---|---|---|---|
| Array in `meta` store, backup v2 | Low: no schema upgrade, atomic with decks | Moving to a dedicated store later is a one-off migration | **Selected** |
| New `profiles` object store (IndexedDB v2) | Medium: version upgrade, blocked-tab handling on iOS | Same | Unnecessary for a handful of small records |
| Session-only edits, not persisted | Very low | Trivial | Edits vanish on reload; does not meet "editable" in practice |
| Profile stored on each saved opponent deck | Medium | Hard: couples two record types in backups | Opponent lists are usually pasted, not saved |
| Keep editing `profiles.json` only | None | — | Impossible on phone and iPad, the primary devices |

## Consequences
- Phone and iPad users can tune which evidenced threats matter most for a playgroup, within the existing cap.
- Library backups gain a second format version. Version 2 files cannot be imported by a build that only understands version 1; the deployed app is a single version, so this only matters for stale cached tabs.
- The library revision counter now covers profile edits, so the backup reminder appears after profile changes.
- `compare()` gains a floor of 1 on multipliers, which the spec already requires. Built-in weights are all at or above 1, so parity fixtures do not change.
- The spec's architecture amendment needs a paragraph describing profile records and backup version 2. The README's backup section needs a line about profiles.
- Tests needed: profile validation bounds, storage round trip and revision bump, v1 and v2 import behaviour, atomic replace failure, the worker rejecting out-of-range weights, and the report recording the weights used.

## Not decided here
- Profile sharing between people. Today that would be by exporting a library; a profile-only export can follow later if it is wanted.
- Per-axis UI design (sliders or steppers). This belongs in the implementation issue.
