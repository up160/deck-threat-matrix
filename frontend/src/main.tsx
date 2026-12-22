import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { listSummary } from "./listSummary";
import { readDeckFile } from "./deckFile";
import { openAllDetails } from "./printing";
import { fixDeck, fixMessage } from "./fixCardName";
import {
  analysedPanels,
  fixedReportDeck,
  panelHolding,
  panelSaved,
  reportKey,
  swapPanels,
  type AnalysedPanels,
  type Side,
} from "./reportDecks";
import { revealResults } from "./revealResults";
import { reportFilename } from "./reportFilename";
import type { Deck, Report, Analysis, Row } from "./types";
import { comparisonToggle } from "./services/comparisons";
import { comparisonCsv, comparisonMarkdown } from "./comparisonExport";
import "./style.css";
import "./print.css";
import { afterImport } from "./afterImport";
import { draftHasContent, reconcileDraft, type Draft } from "./draft";
import { api } from "./services/application";
import { cardDataAge } from "./analysis/report";
import { MatchupOverview } from "./MatchupOverview";
import { swapDecks } from "./swapDecks";
import { tabKeyTarget } from "./tabKeys";
import { Notices } from "./Notices";
import { LibraryTools } from "./LibraryTools";
import { comparisonDecks, comparisonNote } from "./services/comparisons";
import { includeAgain, leaveOut, leaveOutLabel } from "./leaveOut";
import { ProfileEditor } from "./ProfileEditor";
import type { OpponentProfile } from "./profiles";
import {
  forgetDeletedDeck,
  hasUnsavedEdits,
  undoClearedPanel,
  undoDeletedPanel,
  unsavedPanelsWarning,
} from "./deckPanels";

const blank = (): Deck => ({
  name: "",
  commander: "",
  text: "",
  bracket: "B2",
  owner: "",
  notes: "",
  include_in_comparisons: false,
});
const tabs = [
  "Matchup Overview",
  "Threat Matrix",
  "Engines",
  "Matchup",
  "Recommendations",
  "Raw Tags",
  "Forensic Report",
];
function download(value: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Status({ value }: { value: string }) {
  return <span className={"badge " + value.toLowerCase()}>{value}</span>;
}

function DeckPanel({
  side,
  deck,
  setDeck,
  library,
  onSave,
  onDelete,
  onClear,
  busy,
  onError,
}: {
  side: string;
  deck: Deck;
  setDeck: (d: Deck) => void;
  library: Deck[];
  onSave: (d: Deck) => Promise<void>;
  onDelete: (d: Deck) => Promise<void>;
  onClear: (d: Deck) => void;
  busy: boolean;
  onError: (s: string) => void;
}) {
  const [meta, setMeta] = useState(false);
  const [dropping, setDropping] = useState(false);
  const change = (key: keyof Deck, value: unknown) =>
    setDeck({ ...deck, [key]: value });
  return (
    <section
      className={
        "deck-panel " + (side === "Opponent" ? "opponent" : "personal")
      }
    >
      <div className="panel-title">
        <span className="eyebrow">
          {side === "Opponent"
            ? "01 / SCOUT THE THREAT"
            : "02 / KNOW YOUR ANSWERS"}
        </span>
        <h2>
          {side} deck{" "}
          <span className="slot">{deck.id ? "SAVED" : "INPUT"}</span>
        </h2>
      </div>
      <label>
        Load saved deck
        <select
          value={deck.id || ""}
          disabled={busy}
          onChange={(e) => {
            const found = library.find((d) => d.id === Number(e.target.value));
            if (
              hasUnsavedEdits(deck, library) &&
              !window.confirm(
                (found
                  ? `Load “${found.name}” into this panel?`
                  : "Clear this panel for a new deck?") +
                  " Unsaved changes here will be lost.",
              )
            )
              return;
            setDeck(found ? { ...found } : blank());
          }}
        >
          <option value="">New / unsaved deck</option>
          {library.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} · {d.owner || "No owner"}
            </option>
          ))}
        </select>
      </label>
      <div className="field-pair">
        <label>
          Deck name
          <input
            value={deck.name}
            placeholder={side === "Opponent" ? "Opponent’s deck" : "My deck"}
            onChange={(e) => change("name", e.target.value)}
          />
        </label>
        <label>
          Commander
          <input
            value={deck.commander}
            placeholder="Name; partner if applicable"
            onChange={(e) => change("commander", e.target.value)}
          />
        </label>
      </div>
      <label className="list-label">
        Deck list{" "}
        <span>Plain text · quantities optional · drop a .txt file here</span>
        <textarea
          className={dropping ? "dropping" : undefined}
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes("Files")) return;
            e.preventDefault();
            setDropping(true);
          }}
          onDragLeave={() => setDropping(false)}
          onDrop={async (e) => {
            setDropping(false);
            const file = e.dataTransfer.files[0];
            if (!file) return;
            e.preventDefault();
            try {
              change("text", await readDeckFile(file));
            } catch (error) {
              onError(String(error));
            }
          }}
          aria-label={side + " deck list"}
          spellCheck={false}
          value={deck.text}
          onChange={(e) => change("text", e.target.value)}
          placeholder={
            "COMMANDER\n1 Your Commander\n\nDECK\n1 Sol Ring\n1 Arcane Signet\n…"
          }
        />
      </label>
      <div className="panel-actions">
        <label className="button secondary upload">
          Upload .txt
          <input
            type="file"
            accept=".txt,.dec,.dek,.text,text/plain"
            onChange={async (e) => {
              try {
                const file = e.target.files?.[0];
                if (file) change("text", await readDeckFile(file));
              } catch (error) {
                onError(String(error));
              }
              e.target.value = "";
            }}
          />
        </label>
        <span className="muted">{listSummary(deck.text, deck.commander)}</span>
        <button
          className="text-button"
          onClick={() => setMeta(!meta)}
          aria-expanded={meta}
        >
          {meta ? "Hide details" : "Library details"}
        </button>
      </div>
      {meta && (
        <div className="metadata">
          <div className="field-pair">
            <label>
              Owner
              <input
                value={deck.owner}
                onChange={(e) => change("owner", e.target.value)}
              />
            </label>
            <label>
              Saved philosophy
              <select
                value={deck.bracket}
                onChange={(e) => change("bracket", e.target.value)}
              >
                <option>B2</option>
                <option>B3</option>
              </select>
            </label>
          </div>
          <label>
            Notes
            <textarea
              className="notes"
              value={deck.notes}
              onChange={(e) => change("notes", e.target.value)}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={deck.include_in_comparisons}
              onChange={(e) =>
                change("include_in_comparisons", e.target.checked)
              }
            />
            Include in my library comparisons
          </label>
          {deck.updated && (
            <small>
              Updated {new Date(deck.updated).toLocaleString("en-GB")}
            </small>
          )}
        </div>
      )}
      <div className="panel-actions save-actions">
        <button
          className="secondary"
          disabled={busy || !deck.name.trim() || !deck.text.trim()}
          onClick={() => void onSave(deck)}
        >
          {deck.id ? "Update saved deck" : "Save deck"}
        </button>
        {(deck.id !== undefined || hasUnsavedEdits(deck, library)) && (
          <button
            className="text-button"
            disabled={busy}
            onClick={() => onClear(deck)}
          >
            Clear panel
          </button>
        )}
        {deck.id && (
          <>
            <button
              className="text-button"
              disabled={busy}
              onClick={() => {
                const copy = { ...deck };
                delete copy.id;
                setDeck({ ...copy, name: copy.name + " copy" });
              }}
            >
              Make a copy
            </button>
            <button
              className="text-button danger"
              disabled={busy}
              onClick={() => void onDelete(deck)}
            >
              Delete
            </button>
          </>
        )}
      </div>
    </section>
  );
}
type Suggestion = { names: string[]; fixed?: string } | "loading" | "error";
function Warnings({
  deck,
  label,
  onFix,
  onError,
}: {
  deck: Analysis;
  label: string;
  /** Resolves to whether the name was replaced. */
  onFix: (from: string, to: string) => Promise<boolean>;
  onError: (message: string) => void;
}) {
  const [suggestions, setSuggestions] = useState<Record<string, Suggestion>>(
    {},
  );
  async function suggest(input: string) {
    setSuggestions((s) => ({ ...s, [input]: "loading" }));
    try {
      const names = await api<string[]>("/suggest", { name: input });
      setSuggestions((s) => ({ ...s, [input]: { names } }));
    } catch (e) {
      setSuggestions((s) => ({ ...s, [input]: "error" }));
      onError(String(e));
    }
  }
  return (
    <details className="notice">
      <summary>
        {label}: {deck.resolved}/{deck.supplied} resolved ·{" "}
        {deck.confidence.level} confidence
        {deck.warnings.length + deck.unmatched.length > 0
          ? " · review import"
          : ""}
      </summary>
      <p>{deck.confidence.note}</p>
      {deck.warnings.map((w, i) => (
        <p key={i}>{w}</p>
      ))}
      {deck.unmatched.map((c) => {
        const found = suggestions[c.input];
        const done = typeof found === "object" ? found.fixed : undefined;
        return (
          <p key={c.input} className="unresolved-row">
            <strong>Unresolved:</strong>
            <span>
              {c.quantity} {c.input} — {c.reason}
            </span>
            {c.reason !== "service unavailable" && !done && (
              <>
                <button
                  type="button"
                  className="text-button"
                  disabled={found === "loading"}
                  onClick={() => void suggest(c.input)}
                >
                  {found === "loading" ? "Looking…" : "Did you mean…?"}
                </button>
              </>
            )}
            {done && (
              <span>Replaced with {done}. Analyse again to update.</span>
            )}
            {typeof found === "object" && !done && (
              <span className="suggestions">
                {found.names.length === 0 && " No similar names found."}
                {found.names.map((name) => (
                  <button
                    type="button"
                    className="secondary"
                    key={name}
                    onClick={async () => {
                      if (!(await onFix(c.input, name))) return;
                      setSuggestions((s) => ({
                        ...s,
                        [c.input]: { names: found.names, fixed: name },
                      }));
                    }}
                  >
                    {name}
                  </button>
                ))}
              </span>
            )}
          </p>
        );
      })}
      {deck.normalisations.map((c) => (
        <p key={c.input}>
          <strong>Normalised:</strong> {c.input} → {c.matched} ({c.method})
        </p>
      ))}
      {deck.excluded.length > 0 && (
        <p>Excluded sideboard/maybeboard: {deck.excluded.join(", ")}</p>
      )}
    </details>
  );
}
function Matrix({ report }: { report: Report }) {
  return (
    <>
      <p className="muted">
        Scores describe observed roles, not overall power. Expand a category for
        card and rule evidence. Upper bounds allow for missing cards.
      </p>
      <div className="matrix-head">
        <span>Category / evidence</span>
        <span>Opponent</span>
        <span>My deck</span>
      </div>
      {Object.entries(report.opponent.scores).map(([name, score]) => (
        <details className="score-row" key={name}>
          <summary>
            <span>{name}</span>
            <span>
              <b>{score.score.toFixed(1)}</b>
              <small>/5</small>
              <meter min="0" max="5" value={score.score} />
            </span>
            <span>
              <b>{report.mine.scores[name].score.toFixed(1)}</b>
              <small>/5</small>
              <meter min="0" max="5" value={report.mine.scores[name].score} />
            </span>
          </summary>
          <p>{score.description}</p>
          <div className="evidence-columns">
            {[report.opponent, report.mine].map((deck, index) => (
              <section key={index}>
                <h4>
                  {index === 0 ? "Opponent" : "My deck"} · range{" "}
                  {deck.scores[name].range.join("–")}
                </h4>
                <small>
                  Score = min(5, weighted contributions / {score.threshold} × 5)
                </small>
                {deck.scores[name].contributors.length ? (
                  deck.scores[name].contributors.map((c) => (
                    <div className="evidence-card" key={c.card}>
                      <strong>
                        {c.quantity} {c.card}
                      </strong>
                      <span>
                        Contribution {c.weight} · {c.tags.join(", ")}
                      </span>
                      <small>
                        {Object.entries(c.rules)
                          .map(([tag, rules]) => `${tag}: ${rules.join("; ")}`)
                          .join(" / ")}
                      </small>
                    </div>
                  ))
                ) : (
                  <p>No contributors observed. This does not prove absence.</p>
                )}
              </section>
            ))}
          </div>
        </details>
      ))}
    </>
  );
}
function Engines({ report }: { report: Report }) {
  return (
    <div className="evidence-columns">
      {[report.opponent, report.mine].map((deck, i) => (
        <section key={i}>
          <h3>{i === 0 ? "Opponent" : "My deck"} engines</h3>
          {!deck.engines.length && (
            <p>No pattern confidently detected from supplied cards.</p>
          )}
          {deck.engines.map((engine, j) => (
            <article className="engine-card" key={j}>
              <Status value={engine.kind} />
              <h3>{engine.name}</h3>
              <p>{engine.explanation}</p>
              <small>{engine.cards.join(" · ")}</small>
              {engine.source && (
                <p>
                  <a href={engine.source} target="_blank" rel="noreferrer">
                    Pattern reference ↗
                  </a>
                </p>
              )}
            </article>
          ))}
          <p className="muted">
            Patterns show plausible interactions. Card presence does not
            establish an executable combo or deterministic win.
          </p>
        </section>
      ))}
    </div>
  );
}
function MatchRow({ row }: { row: Row }) {
  return (
    <details className="match-row">
      <summary>
        <strong>{row.axis}</strong>
        <span>{row.threat}/5</span>
        <span>{row.coverage}/5</span>
        <Status value={row.status} />
      </summary>
      <p>Opponent contributors: {row.threat_cards.join(", ")}</p>
      <p>
        Threat weight: {row.weight} · profile multiplier:{" "}
        {row.profile_multiplier} · coverage range:{" "}
        {row.coverage_range.join("–")}
      </p>
      {row.answers.length ? (
        row.answers.map((answer) => (
          <div className="evidence-card" key={answer.card}>
            <strong>
              {answer.card} · contribution {answer.weight}
            </strong>
            <span>{answer.reason}</span>
            <small>
              Base {answer.base} × speed {answer.speed_factor} × repeatability{" "}
              {answer.repeat_factor} × resilience {answer.resilience_factor} ×
              breadth {answer.breadth_factor}
            </small>
            <small>{answer.limitations}</small>
          </div>
        ))
      ) : (
        <p>No applicable answers observed.</p>
      )}
    </details>
  );
}
function Matchup({ report }: { report: Report }) {
  return (
    <>
      <div className="formula">
        <h3>How readiness works</h3>
        <code>{report.matchup.formula}</code>
        <p>
          Coverage = min(5, weighted relevant answers / 4 × 5). Pressure =
          (Speed + Combat Scaling + Burst Potential) / 15, capped at 1. Current
          pressure: {report.matchup.pressure}.
        </p>
        <p>
          Strong: coverage ≥ threat and at least 1.5. Adequate: ≥ 75% of threat.
          Weak: ≥ 40%. Critical: below 40%. No observed threat is not proof of
          safety.
        </p>
        <p>{report.matchup.note}</p>
      </div>
      <div className="match-header">
        <span>Opponent threat / evidence</span>
        <span>Threat</span>
        <span>Coverage</span>
        <span>Status</span>
      </div>
      {report.matchup.rows.map((row) => (
        <MatchRow key={row.axis} row={row} />
      ))}
      {!report.matchup.rows.length && (
        <p>Not enough threat evidence to calculate readiness.</p>
      )}
    </>
  );
}
function Recommendations({ report }: { report: Report }) {
  return (
    <>
      <div className="notice">
        <strong>
          Overreaction risk: {report.matchup.overreaction.risk.toUpperCase()}
        </strong>
        {report.matchup.overreaction.advice.map((s) => (
          <p key={s}>{s}</p>
        ))}
        <p>{report.recommendations.message}</p>
      </div>
      {report.recommendations.changes.map((change, i) => (
        <article className="change-card" key={change.add}>
          <div className="change-number">{String(i + 1).padStart(2, "0")}</div>
          <div>
            <div className="tags">
              {change.targeted_hate && <Status value="Targeted hate" />}
              {change.filthy && <Status value="Filthy option" />}
              {change.provisional && <Status value="Provisional" />}
            </div>
            <span className="eyebrow">ADD</span>
            <h3>{change.add}</h3>
            <p>{change.reason}</p>
            <small>Addresses: {change.axes.join(", ")}</small>
            <div className="cut">
              <span className="eyebrow">CUT CANDIDATE</span>
              <h4>{change.cut || "Manual review required"}</h4>
              <p>{change.cut_reason}</p>
            </div>
            <small>{change.bracket_note}</small>
            <p className="muted">
              Indicative prices:{" "}
              {change.prices.eur ? "€" + change.prices.eur : "EUR unavailable"}{" "}
              ·{" "}
              {change.prices.usd ? "$" + change.prices.usd : "USD unavailable"}{" "}
              · no live GBP conversion
            </p>
          </div>
        </article>
      ))}
      {report.recommendations.remaining_gaps?.length ? (
        <p>
          Remaining gaps after this limited catalogue:{" "}
          {report.recommendations.remaining_gaps.join(", ")}.
        </p>
      ) : null}
      {report.recommendations.withheld.map((s) => (
        <p key={s} className="muted">
          Withheld: {s}
        </p>
      ))}
      <details className="notice">
        <summary>{report.bracket_advisory.status}</summary>
        <p>{report.bracket_advisory.note}</p>
        <p>
          Game Changers flagged by cached Scryfall data:{" "}
          {report.bracket_advisory.game_changers.join(", ") || "None flagged"}
        </p>
        <p>
          Extra-turn candidates:{" "}
          {report.bracket_advisory.extra_turn_candidates.join(", ") ||
            "None detected"}{" "}
          · Mass land denial candidates:{" "}
          {report.bracket_advisory.mass_land_denial_candidates.join(", ") ||
            "None detected"}
        </p>
        <p>
          {report.bracket_advisory.snapshot} Missing metadata for{" "}
          {report.bracket_advisory.game_changer_metadata_missing.length}{" "}
          card(s).
        </p>
        <p>
          Observed tutors:{" "}
          {report.bracket_advisory.observed_tutors.join(", ") || "None"}
        </p>
        <p>
          Verified combo patterns:{" "}
          {report.bracket_advisory.observed_combos.join(", ") || "None"}
        </p>
        <a
          href={report.bracket_advisory.source}
          target="_blank"
          rel="noreferrer"
        >
          Official Commander information ↗
        </a>
      </details>
    </>
  );
}
function RawTags({ report }: { report: Report }) {
  const [search, setSearch] = useState("");
  return (
    <>
      <label>
        Filter cards or tags
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="e.g. graveyard hate"
        />
      </label>
      <div className="evidence-columns">
        {[report.opponent, report.mine].map((deck, i) => (
          <section key={i}>
            <h3>{i === 0 ? "Opponent" : "My deck"}</h3>
            {deck.cards
              .filter((c) =>
                (c.name + " " + Object.keys(c.tags).join(" "))
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              )
              .map((card) => (
                <details className="raw-card" key={card.name}>
                  <summary>
                    {card.quantity} {card.name}
                    <small>{Object.keys(card.tags).length} tags</small>
                  </summary>
                  <p>
                    {card.type_line} · MV {card.cmc}
                  </p>
                  <p className="oracle">
                    {card.oracle_text ||
                      card.card_faces
                        .map((f) => f.name + ": " + f.oracle_text)
                        .join("\n\n")}
                  </p>
                  {Object.entries(card.tags).map(([tag, proof]) => (
                    <p key={tag}>
                      <b>{tag}</b>
                      <small> {proof.join("; ")}</small>
                    </p>
                  ))}
                </details>
              ))}
          </section>
        ))}
      </div>
    </>
  );
}
function Forensic({ report }: { report: Report }) {
  return (
    <>
      <div className="evidence-columns">
        {[report.opponent, report.mine].map((deck, i) => (
          <section className="formula" key={i}>
            <span className="eyebrow">{i === 0 ? "OPPONENT" : "MY DECK"}</span>
            <h2>{deck.name}</h2>
            <p>Commander: {deck.commander.join(" + ") || "Unknown"}</p>
            <h4>Likely game plan</h4>
            <p>{deck.overview.plan.join(" · ") || "Insufficient evidence"}</p>
            <h4>Commander role</h4>
            <p>{deck.overview.commander_role}</p>
            <h4>Likely finishers</h4>
            <p>
              {deck.overview.finishers.join(", ") ||
                "None confidently identified"}
            </p>
            <h4>Important interaction</h4>
            <p>{deck.overview.interaction.join(", ") || "None observed"}</p>
            <h4>Likely weaknesses</h4>
            {deck.overview.weaknesses.map((s) => (
              <p key={s}>{s}</p>
            ))}
            <p>
              {deck.overview.lands} lands · average nonland MV{" "}
              {deck.overview.average_mana_value}
            </p>
            <p>
              Resilience: {deck.scores["Resilience / Protection"].score}/5 ·
              confidence {deck.confidence.level}
            </p>
          </section>
        ))}
      </div>
      <h2>Threat evidence</h2>
      <Matrix report={report} />
      <h2>Engines</h2>
      <Engines report={report} />
      <h2>Matchup</h2>
      <Matchup report={report} />
      <h2>Recommended changes</h2>
      <Recommendations report={report} />
    </>
  );
}

function App() {
  const [opponent, setOpponent] = useState<Deck>(blank);
  const [mine, setMine] = useState<Deck>(blank);
  const [library, setLibrary] = useState<Deck[]>([]);
  const [environment, setEnvironment] = useState<"B2" | "B3">("B2");
  const [profile, setProfile] = useState("");
  const [builtIns, setBuiltIns] = useState<OpponentProfile[]>([]);
  const [userProfiles, setUserProfiles] = useState<OpponentProfile[]>([]);
  const [profilesLoaded, setProfilesLoaded] = useState(false);
  const [editingProfiles, setEditingProfiles] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  // Which decks the report is about, so "Did you mean" fixes the right one.
  const [analysed, setAnalysed] = useState<AnalysedPanels>(() =>
    analysedPanels({}, null),
  );
  // My side of a report opened from a library comparison: a saved deck.
  const [reportDeck, setReportDeck] = useState<Deck | null>(null);
  const [bulk, setBulk] = useState<
    {
      id: number;
      name: string;
      readiness: number | null;
      weakness: string;
      confidence: string;
      report: Report;
      /** The saved deck as it was when compared. */
      compared?: Deck;
    }[]
  >([]);
  const [tab, setTab] = useState(tabs[0]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  // Undo offered on the message it was created with; a newer message hides it.
  const [undo, setUndo] = useState<{
    message: string;
    run: () => Promise<void> | void;
  } | null>(null);
  const bulkHeading = useRef<HTMLHeadingElement>(null);
  const reportHeading = useRef<HTMLHeadingElement>(null);
  // Set to the results to show after the next render; cleared once shown.
  const [reveal, setReveal] = useState<"bulk" | "report" | null>(null);
  useEffect(() => {
    if (!reveal) return;
    revealResults(
      (reveal === "bulk" ? bulkHeading : reportHeading).current,
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    setReveal(null);
  }, [reveal]);
  useEffect(() => {
    let close: (() => void) | null = null;
    const before = () => {
      close = openAllDetails(document);
    };
    const after = () => {
      close?.();
      close = null;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  const panels = useRef({ opponent, mine });
  panels.current = { opponent, mine };
  function notifyWithUndo(text: string, run: () => Promise<void> | void) {
    setMessage(text);
    setUndo({ message: text, run });
  }
  function clearPanel(isOpponent: boolean) {
    const before = isOpponent ? opponent : mine;
    (isOpponent ? setOpponent : setMine)(blank());
    setDirty(true);
    notifyWithUndo(
      `Cleared the ${isOpponent ? "opponent" : "my deck"} panel.`,
      () => {
        const now = panels.current;
        if (isOpponent) setOpponent(undoClearedPanel(before, now.opponent));
        else setMine(undoClearedPanel(before, now.mine));
        setMessage("Restored the panel.");
      },
    );
  }
  const [dirty, setDirty] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  useEffect(() => {
    void api<Deck[]>("/decks")
      .then(setLibrary)
      .catch((e) => setError(String(e)));
    void loadProfiles();
  }, []);
  async function loadProfiles() {
    try {
      const result = await api<{
        built_in: OpponentProfile[];
        user: OpponentProfile[];
      }>("/profiles");
      setBuiltIns(result.built_in);
      setUserProfiles(result.user);
    } catch (e) {
      setError(String(e));
    } finally {
      setProfilesLoaded(true);
    }
  }
  // A selected (or restored) profile that no longer exists falls back to none.
  useEffect(() => {
    if (
      profilesLoaded &&
      profile &&
      ![...builtIns, ...userProfiles].some((p) => p.name === profile)
    )
      setProfile("");
  }, [profilesLoaded, profile, builtIns, userProfiles]);
  // Bring back unsaved inputs after a reload (Safari often reloads background tabs).
  useEffect(() => {
    let cancelled = false;
    void Promise.all([api<Draft | null>("/draft"), api<Deck[]>("/decks")])
      .then(([stored, decks]) => {
        if (cancelled || !stored) return;
        const draft = reconcileDraft(stored, decks);
        setOpponent(draft.opponent);
        setMine(draft.mine);
        setEnvironment(draft.environment);
        setProfile(draft.profile);
        if (draftHasContent(draft))
          setMessage("Restored your unsaved inputs from this device.");
      })
      .catch(() => undefined) // The draft is best effort; the library is unaffected.
      .finally(() => {
        if (!cancelled) setDraftReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!draftReady) return;
    const timer = setTimeout(() => {
      void api("/draft", { opponent, mine, environment, profile }, "PUT").catch(
        () => undefined,
      );
    }, 400);
    return () => clearTimeout(timer);
  }, [draftReady, opponent, mine, environment, profile]);
  const alterOpponent = (d: Deck) => {
    setOpponent(d);
    setDirty(true);
  };
  const alterMine = (d: Deck) => {
    setMine(d);
    setDirty(true);
  };
  async function save(deck: Deck) {
    setError("");
    try {
      const saved = await api<Deck>(
        deck.id ? "/decks/" + deck.id : "/decks",
        deck,
        deck.id ? "PUT" : "POST",
      );
      setLibrary(await api<Deck[]>("/decks"));
      if (deck === opponent) setOpponent(saved);
      else setMine(saved);
      const panel = deck === opponent ? "opponent" : "mine";
      setAnalysed((a) => panelSaved(a, panel, deck.id, saved.id));
      setMessage("Saved on this device: " + saved.name);
    } catch (e) {
      setError(String(e));
    }
  }
  /** A change to a saved deck was refused: say why, and show the library as it is now. */
  async function libraryChangedElsewhere(reason: unknown) {
    setError(String(reason));
    await api<Deck[]>("/decks").then(setLibrary, () => undefined);
  }
  /**
   * Changes a saved deck's comparison flag and nothing else. `seen` is the deck
   * as the page last saw it; the change is refused if its id now belongs to a
   * different one. Returns the stored deck, or null when nothing was changed.
   */
  async function setIncluded(
    seen: Deck,
    include: boolean,
  ): Promise<Deck | null> {
    setError("");
    try {
      const id = seen.id!;
      const saved = await api<Deck>(
        `/decks/${id}/comparison`,
        { include, seen },
        "PUT",
      );
      setLibrary(await api<Deck[]>("/decks"));
      const sync = (d: Deck) =>
        include ? includeAgain(d, id) : leaveOut(d, id);
      setOpponent(sync);
      setMine(sync);
      return saved;
    } catch (e) {
      await libraryChangedElsewhere(e);
      return null;
    }
  }
  async function leaveOutOfComparisons(seen: Deck) {
    const left = await setIncluded(seen, false);
    if (!left) return;
    notifyWithUndo(
      `Left “${left.name}” out of library comparisons.`,
      async () => {
        const back = await setIncluded(left, true);
        setMessage(back ? `Included “${back.name}” in comparisons again.` : "");
      },
    );
  }
  async function toggleIncluded(seen: Deck, include: boolean) {
    const saved = await setIncluded(seen, include);
    if (!saved) return;
    setMessage(
      include
        ? `“${saved.name}” will be included in library comparisons.`
        : `“${saved.name}” will be left out of future library comparisons.`,
    );
  }
  /** Puts a suggested name into the deck the report is about. */
  async function fixName(
    side: Side,
    from: string,
    to: string,
  ): Promise<boolean> {
    setError("");
    if (side === "mine" && reportDeck)
      return fixSavedDeck(reportDeck, from, to);
    const panel = panelHolding(analysed, side, { opponent, mine });
    if (!panel) {
      setMessage(
        "Nothing was changed: the deck this report is about is no longer in a panel. Load it and edit the line yourself, then analyse again.",
      );
      return false;
    }
    const deck = panel === "opponent" ? opponent : mine;
    const fixed = fixDeck(deck, from, to);
    const changed = fixed !== deck;
    if (changed) (panel === "opponent" ? alterOpponent : alterMine)(fixed);
    const place = panel === "opponent" ? "the opponent list" : "my deck list";
    setMessage(fixMessage(from, to, place, changed));
    return changed;
  }
  async function fixSavedDeck(
    seen: Deck,
    from: string,
    to: string,
  ): Promise<boolean> {
    try {
      const { deck, fixed } = await api<{ deck: Deck; fixed: boolean }>(
        `/decks/${seen.id}/card-name`,
        { seen, from, to },
        "PUT",
      );
      setLibrary(await api<Deck[]>("/decks"));
      if (fixed) {
        // A panel holding this deck gets the fix too, or saving it would undo it.
        const sync = (d: Deck) => (d.id === deck.id ? fixDeck(d, from, to) : d);
        setOpponent(sync);
        setMine(sync);
        setReportDeck((current) => fixedReportDeck(current, seen, deck));
        setDirty(true);
      }
      setMessage(fixMessage(from, to, `your saved deck “${deck.name}”`, fixed));
      return fixed;
    } catch (e) {
      await libraryChangedElsewhere(e);
      return false;
    }
  }
  async function remove(deck: Deck) {
    try {
      const id = deck.id!;
      const stored = library.find((d) => d.id === id) ?? deck;
      const before = { opponent, mine };
      await api("/decks/" + id, undefined, "DELETE");
      setLibrary(await api<Deck[]>("/decks"));
      // The other panel may hold the same saved deck; keep its list as unsaved.
      const after =
        deck === opponent
          ? { opponent: blank(), mine: forgetDeletedDeck(mine, id) }
          : { opponent: forgetDeletedDeck(opponent, id), mine: blank() };
      setOpponent(after.opponent);
      setMine(after.mine);
      notifyWithUndo(`Deleted “${stored.name}”.`, async () => {
        try {
          await api("/decks/restore", stored, "POST");
          setLibrary(await api<Deck[]>("/decks"));
          const now = panels.current;
          setOpponent(
            undoDeletedPanel(before.opponent, after.opponent, now.opponent),
          );
          setMine(undoDeletedPanel(before.mine, after.mine, now.mine));
          setMessage(`Restored “${stored.name}”.`);
        } catch (e) {
          setError(String(e));
        }
      });
    } catch (e) {
      setError(String(e));
    }
  }
  async function analyse(all = false) {
    setError("");
    setMessage("");
    setBusy(all ? "Comparing your library…" : "Analysing matchup…");
    try {
      const base = {
        opponent,
        environment,
        profile,
        profile_weights: userProfiles.find((p) => p.name === profile)?.weights,
      };
      if (all) {
        const result = await api<{ decks: typeof bulk }>("/analyse-all", base);
        const saved = await api<Deck[]>("/decks");
        setLibrary(saved);
        setBulk(
          result.decks.map((row) => ({
            ...row,
            compared: saved.find((d) => d.id === row.id),
          })),
        );
        setReport(null);
        setReveal("bulk");
      } else {
        setReport(await api<Report>("/analyse", { ...base, mine }));
        setBulk([]);
        setReveal("report");
      }
      setAnalysed(analysedPanels(opponent, all ? null : mine));
      setReportDeck(null);
      setDirty(false);
      setTab(tabs[0]);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy("");
    }
  }
  async function copy() {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.markdown);
      setMessage("Markdown copied.");
    } catch {
      setError("Clipboard unavailable. Use Download Markdown instead.");
    }
  }
  return (
    <>
      <header>
        <a
          className="brand"
          href={import.meta.env.BASE_URL}
          aria-label="Deck Threat Matrix home"
        >
          <span className="brand-icon">▦</span>
          <span>
            DECK THREAT
            <br />
            <b>MATRIX</b>
          </span>
        </a>
        <div className="header-note">
          <span className="local-dot" />
          BROWSER-LOCAL INTELLIGENCE <span className="version">V1.0</span>
        </div>
      </header>
      <main>
        <Notices
          error={error}
          message={message}
          action={
            undo && undo.message === message
              ? {
                  label: "Undo",
                  run: () => {
                    setUndo(null);
                    void undo.run();
                  },
                }
              : undefined
          }
          onDismiss={() => {
            setError("");
            setMessage("");
            setUndo(null);
          }}
        />
        <LibraryTools
          busy={!!busy}
          onError={setError}
          unsavedWarning={unsavedPanelsWarning(opponent, mine, library)}
          onChanged={() =>
            afterImport({
              clearNotice: () => {
                setMessage("");
                setUndo(null);
              },
              clearPanels: () => {
                setOpponent(blank());
                setMine(blank());
                setDirty(true);
              },
              reload: async () => {
                setLibrary(await api<Deck[]>("/decks"));
                await loadProfiles();
              },
            })
          }
        />
        <div className="intro">
          <div>
            <span className="eyebrow">COMMANDER / MATCHUP ANALYSIS</span>
            <h1>
              Know the threat.
              <br />
              <span>Keep your identity.</span>
            </h1>
            <p>
              Evidence over power-level vibes. Find the gaps, make the fewest
              changes, bring the stank.
            </p>
          </div>
          <div className="philosophy">
            <label>
              Target environment
              <select
                aria-label="Target environment"
                disabled={!!busy}
                value={environment}
                onChange={(e) => {
                  setEnvironment(e.target.value as "B2" | "B3");
                  setDirty(true);
                }}
              >
                <option value="B2">High-end B2</option>
                <option value="B3">B3</option>
              </select>
            </label>
            <label>
              Opponent profile
              <select
                aria-label="Opponent profile"
                disabled={!!busy}
                value={profile}
                onChange={(e) => {
                  setProfile(e.target.value);
                  setDirty(true);
                }}
              >
                <option value="">No profile — list evidence only</option>
                <optgroup label="Built-in">
                  {builtIns.map((p) => (
                    <option key={p.name}>{p.name}</option>
                  ))}
                </optgroup>
                {userProfiles.length > 0 && (
                  <optgroup label="My profiles">
                    {userProfiles.map((p) => (
                      <option key={p.name}>{p.name}</option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
            <button
              className="text-button"
              aria-expanded={editingProfiles}
              disabled={!!busy}
              onClick={() => setEditingProfiles(!editingProfiles)}
            >
              {editingProfiles ? "Hide profiles" : "View and edit profiles"}
            </button>
            <small>
              {environment === "B2"
                ? "Thematic. Explosive. Minimal tutors."
                : "Stronger consistency and compact engines allowed."}{" "}
              Personal philosophy; official brackets checked separately.
            </small>
          </div>
        </div>
        {editingProfiles && (
          <ProfileEditor
            key={
              profile +
              ":" +
              (userProfiles.find((p) => p.name === profile)?.updated ?? "")
            }
            builtIns={builtIns}
            userProfiles={userProfiles}
            selected={profile}
            busy={!!busy}
            onSaved={(list, select) => {
              setUserProfiles(list);
              setProfile(select);
              setDirty(true);
            }}
            onDeleted={(deleted, index, list) => {
              setUserProfiles(list);
              setProfile("");
              setDirty(true);
              notifyWithUndo(
                `Deleted the profile “${deleted.name}”.`,
                async () => {
                  try {
                    setUserProfiles(
                      await api<OpponentProfile[]>(
                        "/profiles/restore",
                        { profile: deleted, index },
                        "POST",
                      ),
                    );
                    // Re-select it unless another profile was chosen since.
                    setProfile((current) => current || deleted.name);
                    setDirty(true);
                    setMessage(`Restored the profile “${deleted.name}”.`);
                  } catch (e) {
                    setError(String(e));
                  }
                },
              );
            }}
            onMessage={setMessage}
            onError={setError}
          />
        )}
        <fieldset disabled={!!busy} className="input-fieldset">
          <div className="deck-grid">
            <DeckPanel
              side="Opponent"
              deck={opponent}
              setDeck={alterOpponent}
              library={library}
              onSave={save}
              onDelete={remove}
              onClear={() => clearPanel(true)}
              busy={!!busy}
              onError={setError}
            />
            <button
              type="button"
              className="secondary swap-decks"
              aria-label="Swap opponent and my deck"
              title="Swap opponent and my deck"
              onClick={() => {
                const next = swapDecks(opponent, mine);
                setOpponent(next.opponent);
                setMine(next.mine);
                setAnalysed(swapPanels);
                setDirty(true);
                notifyWithUndo("Swapped the deck panels.", () => {
                  const now = panels.current;
                  const back = swapDecks(now.opponent, now.mine);
                  setOpponent(back.opponent);
                  setMine(back.mine);
                  setAnalysed(swapPanels);
                  setMessage("Swapped back.");
                });
              }}
            >
              <span aria-hidden="true">⇄</span> Swap
            </button>
            <DeckPanel
              side="My"
              deck={mine}
              setDeck={alterMine}
              library={library}
              onSave={save}
              onDelete={remove}
              onClear={() => clearPanel(false)}
              busy={!!busy}
              onError={setError}
            />
          </div>
        </fieldset>
        <div className="analyse-bar">
          <div>
            <button
              className="primary"
              disabled={!!busy || !opponent.text.trim() || !mine.text.trim()}
              onClick={() => void analyse()}
            >
              {busy || "ANALYSE MATCHUP"} <span aria-hidden="true">↗</span>
            </button>
            <button
              className="secondary"
              disabled={!!busy || !opponent.text.trim()}
              onClick={() => void analyse(true)}
            >
              Analyse against all my decks{" "}
              <span className="count">
                {comparisonDecks(library, opponent.id).length}
              </span>
            </button>
          </div>
          <small>
            Stored on this device. No connection to your Mac.
            <br />
            Only card names that aren’t saved on this device, or were saved over
            a week ago, are sent to Scryfall.
            <br />
            {comparisonNote(library, opponent.id)}
            {comparisonDecks(library, opponent.id).map((d) => (
              <button
                type="button"
                className="text-button leave-out"
                key={d.id}
                onClick={() => void leaveOutOfComparisons(d)}
              >
                Leave out {leaveOutLabel(d)}
              </button>
            ))}
          </small>
        </div>
        {busy && (
          <p className="notice" role="status">
            {busy} Resolving card names, checking roles and collecting evidence.
            Please keep this window open. Analysis runs on this device.
          </p>
        )}
        {dirty && (report || bulk.length > 0) && (
          <div className="notice">
            Inputs changed. The report below reflects the previous analysis; run
            it again to update.
          </div>
        )}
        {bulk.length > 0 && (
          <section className="results">
            <span className="eyebrow">YOUR LIBRARY / MATCHUP READINESS</span>
            <h2 ref={bulkHeading} tabIndex={-1}>
              Choose your weapon.
            </h2>
            <p className="muted">
              Observed coverage rankings, not predicted win rates. Confidence
              and missing cards matter.
            </p>
            <div className="export-buttons">
              <button
                className="secondary"
                onClick={() =>
                  download(
                    comparisonCsv(bulk),
                    "deck-threat-library-comparison.csv",
                    "text/csv",
                  )
                }
              >
                Download CSV
              </button>
              <button
                className="secondary"
                onClick={() => {
                  navigator.clipboard
                    .writeText(comparisonMarkdown(bulk))
                    .then(() => setMessage("Comparison table copied."))
                    .catch(() =>
                      setError(
                        "Clipboard unavailable. Use Download CSV instead.",
                      ),
                    );
                }}
              >
                Copy Markdown
              </button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>My deck</th>
                    <th>Readiness</th>
                    <th>Confidence</th>
                    <th>Biggest observed weakness</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {bulk.map((row) => (
                    <tr key={row.id}>
                      <td>{row.name}</td>
                      <td>
                        {row.readiness === null ? "—" : row.readiness + "%"}
                      </td>
                      <td>{row.confidence}</td>
                      <td>{row.weakness}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="secondary"
                            onClick={() => {
                              setReport(row.report);
                              setReportDeck(row.compared ?? null);
                              setTab(tabs[0]);
                              setReveal("report");
                            }}
                          >
                            Open report
                          </button>
                          {(() => {
                            const toggle = comparisonToggle(
                              library,
                              row.compared,
                            );
                            return (
                              toggle && (
                                <button
                                  className="secondary"
                                  onClick={() =>
                                    void toggleIncluded(
                                      row.compared!,
                                      toggle.include,
                                    )
                                  }
                                >
                                  {toggle.label}
                                </button>
                              )
                            );
                          })()}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        {report ? (
          <section className="results">
            <div className="results-heading">
              <div>
                <span className="eyebrow">
                  ANALYSIS COMPLETE / FORMULA {report.matchup.version}
                </span>
                <h2 ref={reportHeading} tabIndex={-1}>
                  The evidence is in.
                </h2>
                <small>
                  {new Date(report.generated).toLocaleString("en-GB")} ·{" "}
                  {report.environment} · {report.profile || "No profile"}
                  <br />
                  {cardDataAge(report)}
                </small>
              </div>
              <div className="export-buttons">
                <button className="secondary" onClick={() => window.print()}>
                  Print / save as PDF
                </button>
                <button className="secondary" onClick={() => void copy()}>
                  Copy Markdown
                </button>
                <button
                  className="secondary"
                  onClick={() =>
                    download(
                      report.markdown,
                      reportFilename(
                        report.opponent.name,
                        report.mine.name,
                        "md",
                      ),
                      "text/markdown",
                    )
                  }
                >
                  Download Markdown
                </button>
                <button
                  className="secondary"
                  onClick={() =>
                    download(
                      JSON.stringify(report, null, 2),
                      reportFilename(
                        report.opponent.name,
                        report.mine.name,
                        "json",
                      ),
                      "application/json",
                    )
                  }
                >
                  Download JSON
                </button>
              </div>
            </div>
            <Warnings
              key={"opponent " + reportKey(report, reportDeck?.id)}
              deck={report.opponent}
              label="Opponent"
              onError={setError}
              onFix={(from, to) => fixName("opponent", from, to)}
            />
            <Warnings
              key={"mine " + reportKey(report, reportDeck?.id)}
              deck={report.mine}
              label="My deck"
              onError={setError}
              onFix={(from, to) => fixName("mine", from, to)}
            />
            <div className="tabs" role="tablist" aria-label="Report views">
              {tabs.map((t) => (
                <button
                  role="tab"
                  id={"tab-" + tabs.indexOf(t)}
                  aria-controls="report-panel"
                  aria-selected={tab === t}
                  key={t}
                  tabIndex={tab === t ? 0 : -1}
                  className={tab === t ? "active" : ""}
                  onClick={() => setTab(t)}
                  onKeyDown={(e) => {
                    const next = tabKeyTarget(
                      e.key,
                      tabs.indexOf(t),
                      tabs.length,
                    );
                    if (next === null) return;
                    e.preventDefault();
                    setTab(tabs[next]);
                    document.getElementById("tab-" + next)?.focus();
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
            <div
              className="report-content"
              id="report-panel"
              role="tabpanel"
              aria-labelledby={"tab-" + tabs.indexOf(tab)}
            >
              {tab === "Matchup Overview" ? (
                <MatchupOverview report={report} />
              ) : tab === "Threat Matrix" ? (
                <Matrix report={report} />
              ) : tab === "Engines" ? (
                <Engines report={report} />
              ) : tab === "Matchup" ? (
                <Matchup report={report} />
              ) : tab === "Recommendations" ? (
                <Recommendations report={report} />
              ) : tab === "Raw Tags" ? (
                <RawTags report={report} />
              ) : (
                <Forensic report={report} />
              )}
            </div>
          </section>
        ) : (
          !busy &&
          bulk.length === 0 && (
            <section className="empty-state">
              <span className="empty-icon">▦</span>
              <h3>Two decks. One honest assessment.</h3>
              <p>
                Paste a full list or a handful of suspicious cards.
                <br />
                Every score comes with receipts.
              </p>
              <div>
                <span>01 / IMPORT</span>
                <span>02 / INSPECT</span>
                <span>03 / ADAPT</span>
              </div>
            </section>
          )
        )}
      </main>
      <footer>
        <span>DECK THREAT MATRIX</span>
        <p>Deterministic heuristics · no LLM required · no win-rate claims</p>
        <span>BUILT FOR COMMANDER NIGHT</span>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
