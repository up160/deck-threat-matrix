import { useState } from "react";
import { api } from "./services/application";
import {
  PROFILE_AXES,
  PROFILE_MAX,
  PROFILE_MIN,
  clampWeight,
  copyName,
  uniqueName,
  type OpponentProfile,
} from "./profiles";

/**
 * View built-in opponent profiles and edit your own (ADR 0004). Built-ins are
 * read-only; "Duplicate to edit" makes an editable copy. Remount with a `key`
 * per selected profile so the form starts from that profile.
 */
export function ProfileEditor({
  builtIns,
  userProfiles,
  selected,
  busy,
  onSaved,
  onDeleted,
  onMessage,
  onError,
}: {
  builtIns: OpponentProfile[];
  userProfiles: OpponentProfile[];
  selected: string;
  busy: boolean;
  onSaved: (list: OpponentProfile[], select: string) => void;
  /** Called after a delete with the profile and its old position, for Undo. */
  onDeleted: (
    profile: OpponentProfile,
    index: number,
    list: OpponentProfile[],
  ) => void;
  onMessage: (s: string) => void;
  onError: (s: string) => void;
}) {
  const builtIn = builtIns.find((p) => p.name === selected);
  const mine = userProfiles.find((p) => p.name === selected);
  const [name, setName] = useState(mine?.name ?? "");
  const [description, setDescription] = useState(mine?.description ?? "");
  const [tendencies, setTendencies] = useState(
    (mine?.tendencies ?? []).join("\n"),
  );
  const [weights, setWeights] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      PROFILE_AXES.map((axis) => [
        axis,
        (mine?.weights[axis] ?? PROFILE_MIN).toFixed(2),
      ]),
    ),
  );
  const [working, setWorking] = useState(false);
  const taken = [...builtIns, ...userProfiles].map((p) => p.name);

  async function put(profile: OpponentProfile, replacing?: string) {
    setWorking(true);
    onError("");
    try {
      const list = await api<OpponentProfile[]>(
        "/profiles",
        { profile, replacing },
        "PUT",
      );
      onSaved(list, profile.name.trim());
      return true;
    } catch (e) {
      onError(String(e));
      return false;
    } finally {
      setWorking(false);
    }
  }
  async function duplicate(source: OpponentProfile) {
    const copy = { ...source, name: copyName(source.name, taken) };
    delete copy.builtIn;
    delete copy.updated;
    if (await put(copy))
      onMessage(`Copied “${source.name}” to “${copy.name}”. Edit it below.`);
  }
  async function create() {
    const profile = {
      name: uniqueName("Playgroup profile", taken),
      description: "",
      weights: {},
      tendencies: [],
    };
    if (await put(profile))
      onMessage(`Created “${profile.name}”. Raise the threats it cares about.`);
  }
  async function save() {
    if (!mine) return;
    const clamped: Record<string, number> = {};
    let adjusted = false;
    for (const axis of PROFILE_AXES) {
      const value = clampWeight(weights[axis]);
      if (value !== Number(weights[axis])) adjusted = true;
      if (value > PROFILE_MIN) clamped[axis] = value;
    }
    const ok = await put(
      {
        name,
        description,
        weights: clamped,
        tendencies: tendencies.split("\n"),
      },
      mine.name,
    );
    if (ok)
      onMessage(
        "Profile saved on this device." +
          (adjusted
            ? ` Weights were kept between ${PROFILE_MIN.toFixed(2)} and ${PROFILE_MAX.toFixed(2)}.`
            : ""),
      );
  }
  async function remove() {
    if (!mine) return;
    const index = userProfiles.indexOf(mine);
    setWorking(true);
    try {
      const list = await api<OpponentProfile[]>(
        "/profiles",
        { name: mine.name },
        "DELETE",
      );
      onDeleted(mine, index, list);
    } catch (e) {
      onError(String(e));
    } finally {
      setWorking(false);
    }
  }
  const disabled = busy || working;
  return (
    <section className="formula profile-editor" aria-label="Profile editor">
      <span className="eyebrow">OPPONENT PROFILES</span>
      <h3>{selected || "No profile selected"}</h3>
      <p>
        A profile raises the weight of threats the opponent’s list actually
        shows, from ×{PROFILE_MIN.toFixed(2)} (no change) to ×
        {PROFILE_MAX.toFixed(2)}. It never adds threats that are not in the
        list. Profiles stay on this device and are included in library backups.
      </p>
      {builtIn && (
        <>
          <p>
            <strong>Built-in profile (read-only).</strong> {builtIn.description}
          </p>
          <p>
            {PROFILE_AXES.filter((a) => builtIn.weights[a] > PROFILE_MIN)
              .map((a) => `${a} ×${builtIn.weights[a].toFixed(2)}`)
              .join(" · ") || "No raised threats."}
          </p>
          {builtIn.tendencies.length > 0 && (
            <p>Tendencies: {builtIn.tendencies.join(", ")}.</p>
          )}
          <button
            className="secondary"
            disabled={disabled}
            onClick={() => void duplicate(builtIn)}
          >
            Duplicate to edit
          </button>
        </>
      )}
      {mine && (
        <>
          <div className="field-pair">
            <label>
              Profile name
              <input
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Description
              <input
                value={description}
                maxLength={500}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
          </div>
          <div className="field-pair">
            {PROFILE_AXES.map((axis) => (
              <label key={axis}>
                {axis}
                <input
                  type="number"
                  inputMode="decimal"
                  min={PROFILE_MIN}
                  max={PROFILE_MAX}
                  step={0.01}
                  value={weights[axis]}
                  onChange={(e) =>
                    setWeights({ ...weights, [axis]: e.target.value })
                  }
                />
              </label>
            ))}
          </div>
          <label>
            Tendencies (one per line, up to 12; shown for reference)
            <textarea
              className="notes"
              value={tendencies}
              onChange={(e) => setTendencies(e.target.value)}
            />
          </label>
          <div className="panel-actions">
            <button
              className="secondary"
              disabled={disabled || !name.trim()}
              onClick={() => void save()}
            >
              Save profile
            </button>
            <button
              className="text-button"
              disabled={disabled}
              onClick={() => void duplicate(mine)}
            >
              Duplicate
            </button>
            <button
              className="text-button danger"
              disabled={disabled}
              onClick={() => void remove()}
            >
              Delete profile
            </button>
          </div>
        </>
      )}
      {!builtIn && !mine && (
        <p>Choose a profile above to view it, or start a new one.</p>
      )}
      <button
        className="text-button"
        disabled={disabled}
        onClick={() => void create()}
      >
        New profile
      </button>
    </section>
  );
}
