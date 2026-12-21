# Deck Threat Matrix — V1 specification

Status: Approved

## Purpose
A local-first Commander deck analysis app that explains observed threats, relevant answers and the smallest useful matchup improvements. Scores are transparent heuristics, not win probabilities or proof of deck power.

## Approved product choices
- FastAPI, SQLite, React with TypeScript and Vite. No authentication or cloud deployment. Bind to localhost.
- One macOS startup command; dependency installation on first run. Database and card cache in an ignored project-local data directory.
- Paste or upload text lists on opponent and personal deck panels. Separate commander field; recognise COMMANDER sections, quantities and common export noise. Report unresolved names and excluded sideboard/maybeboard entries.
- Full and partial lists supported. Report observed scores and uncertainty ranges, with confirmed threats distinguished from unknown answer coverage. Never extrapolate missing cards as fact.
- B2 and B3 are the user's philosophy profiles. Official Commander bracket concerns appear separately and are advisory. V1 uses cached Scryfall Game Changer metadata and conservative extra-turn/mass-land-denial candidates, with missing data reported; it does not bundle a maintained official restriction snapshot or certify brackets.
- Optional editable Opponent profile only increases weights for threats evidenced in the supplied list (see Opponent profiles below).
- Curated recommendation catalogue with editable rules. Up to five suggested changes, including zero. Exact candidate cuts have reasons and uncertainty. Partial-list recommendations are provisional; never cut the commander, basic mana infrastructure or an identified core engine simply for low tag count.
- Small verified combo catalogue; all other detected patterns explicitly labelled synergy or engine. Distinguish combo from deterministic win and describe prerequisites and limitations.
- Save decks with name, commander, bracket, owner, list, notes, updated date and explicit inclusion in personal bulk comparisons. Support editing and deletion.
- Export reports as copied Markdown and downloadable JSON. Export the library comparison table as a downloadable CSV (cells that start with a formula character are neutralised) or copied Markdown.
- Calibration uses synthetic test decks and real user lists when available. No simulated multiplayer results are claimed.

## Card data and parsing
Scryfall resolves exact names first, followed by explicitly reported fuzzy matches. Store canonical name, oracle text, mana cost/value, colours, colour identity, types, keywords, legalities, prices and all faces. Cache successful results and short-lived misses; distinguish service failures from unknown cards. Pace requests conservatively, identify the application, honour rate limiting and retry instructions. Cached analysis works offline; uncached omissions lower confidence. User data remains local; card names are sent to Scryfall on cache misses.

Commander supplied separately is counted once when also present in the main list. A type heading such as `Lands (30)` ends the commander section, and after a blank line also ends a sideboard, maybeboard or companion section; with no blank line the cards stay excluded and, unless the list is already a full 100 cards, the report says so. Recognised partner/background configurations are represented without silently inventing legality. Commander inference requires a labelled section. Colour identity and Commander legality issues are warnings. Full list confidence also depends on resolution and validity, not merely line count.

## Analysis contract
Provide all 25 requested categories, including independent Stank Score. Each score exposes contributing cards, tags, rule identifiers and contribution weights. Density and role strength influence scores; raw quantity must not make ordinary basic lands look like engines. Multi-face tagging retains face provenance and does not assume both faces are simultaneously available.

Modular components: parser, scryfall_client, card_cache, tagger, tag_overrides, deck_analyser, synergy_detector, threat_scorer, matchup_analyser, recommendation_engine, opponent_profiles, deck_profiles and report_generator. Data-driven JSON files hold overrides, engine patterns, verified combos, profiles and recommendation candidates.

The report includes game plan, commander role, engines, likely finishers, interaction, weaknesses, resilience, confidence and recommendations. Claims reference observed cards. Unknown features and heuristic blind spots are explicit.

## Initial scoring methodology
Version all formulae and expose coefficients in configuration. Category score = min(5, sum of weighted observed card contributions / category saturation threshold * 5). Define role-specific weights and thresholds; avoid counting the same physical card repeatedly within one category. Stank uses swing effects and corroborated engine patterns, independently of total power.

Matchup axes map opponent threats to relevant answer tags and answer applicability. Answers receive adjustments for mana cost, instant-speed availability, repeatability, resilience and breadth. Card evidence explains each adjustment; repeated activations do not count as extra physical cards. Narrow answers contribute only to eligible threats. General counterspells cannot imply removal of resolved permanents.

For each evidenced threat axis, threat severity T is 0–5 and coverage C is 0–5. Initial status thresholds: Strong C >= T; Adequate C >= 0.75T; Weak C >= 0.4T; otherwise Critical. Coverage must meet an absolute floor to be Strong against very low threats. Zero observed threat is labelled not evidenced, not safe.

Readiness = round(100 * (0.85 * weighted mean(min(1,C/max(T,1))) + 0.15 * pressure)), bounded 0–100. Threat weight = T squared * profile multiplier (maximum 1.15). Pressure is a documented 0–1 function of observed speed, combat/burst potential and finishers. If no meaningful threats are evidenced, readiness is unavailable. Readiness is a coverage index, never a win probability. Partial-list uncertainty is shown separately rather than hidden in a fabricated precision adjustment.

Confidence combines list completeness, resolved fraction and commander identification. Uncertainty ranges are conservative heuristic bounds on unobserved contribution, not statistical confidence intervals. Observed scores remain visible even when confidence is low.

Overreaction evaluates existing relevant answer density and breadth. Strong coverage suppresses extra hate recommendations; medium/high risk explains which additional narrow slots would be redundant. Recommendations obey commander colour identity when known, avoid duplicates and ultra-premium cards, prefer useful broad answers, preserve theme and explicitly distinguish targeted hate and filthy options. Missing commander identity prevents colour-dependent recommendations.

## Interface
Responsive dark layout with subtle modern retro details, readable body text, colour-blind-friendly blue/orange/purple palette and non-colour status labels. Two deck panels with paste/upload/load/save, commander, environment and opponent profile. Analyse Matchup and Analyse Against All My Decks actions. Tabs: Matchup Overview, Threat Matrix, Engines, Matchup, Recommendations, Raw Tags, plus Forensic Report access. Expandable evidence, clear loading/error states and accessible controls. No sound or decorative animation.

## Verification and acceptance
Unit tests cover parsing, normalisation with mocked Scryfall, tagging, incomplete lists, commander identification, scoring, relevant coverage and overreaction. Synthetic fixtures exercise graveyards, enchantments, sacrifice, commander damage and already-covered matchups. Include integration tests for persistence and API analysis. Run backend tests/lint/type checks and frontend type-check/lint/build, then browser-check paste/upload, analysis, evidence, saving/reloading, bulk comparison and exports. Report unverified paths honestly.

## Boundaries and extension points
No LLM requirement, automatic recommendation search, Moxfield/Archidekt import, full Spellbook integration, goldfish simulation or deck ownership tracking in V1. Define provider and pattern interfaces for future additions. Deterministic heuristics cannot prove absence of threats, exhaustive combo recognition, game outcomes or complete rules correctness. Price data is optional and currency-labelled; unavailable prices are not treated as free.

## Approved architecture amendment — 23 October 2026

ADR 0003 supersedes the original FastAPI/SQLite production architecture. The deployed V1 is a public GitHub Pages React/TypeScript application with deterministic analysis in a Web Worker, IndexedDB device-local storage and direct Scryfall requests. No hosted backend or personal computer/network exposure. All report modes, scoring and deck-library behaviours above remain; the HTTP API is replaced with local typed services.

Libraries are independent per device. Unsaved panel inputs (both deck panels, target environment and opponent profile) are kept as one device-local draft in IndexedDB and restored when the app reopens, so a browser reload does not lose a pasted list. The draft is best effort and is not a saved deck: it does not change library revisions or changes-since-export, is excluded from library exports and survives library imports. Clearing website data removes it. A restored panel whose saved deck no longer exists becomes an unsaved deck with the same contents. Version 2 JSON library exports include saved deck metadata/lists/notes and user opponent profiles; version 1 exports (decks only) remain importable. Report JSON is not a library backup. Imports validate and preview before explicitly replacing the local library atomically. Card cache is rebuildable and is not included. Persistence status and changes-since-export are shown; failed persistence or quota errors must never be presented as successful saves. Public assets contain no personal SQLite data, backups, local notes or synced source documents. Publication uses GitHub Actions; live iPhone/iPad Safari tests require actual device access and must not be claimed based solely on desktop testing.

## Matchup overview (issue #5)
The default report is a readable one-page overview: coverage verdict, separate relative-strength and personal-environment checks, the three highest observed threat axes with contributing cards and applicable answers, timing-aware play pointers and minimal change candidates. Detailed tabs and legacy Blast export fields remain. Markdown and JSON include the overview. Coverage readiness remains independent of relative strength, and is never a win probability.

Relative strength compares Speed, Card Advantage, Tutors / Consistency, Resilience / Protection, Spot Interaction, Burst Potential, Combat Scaling and Combo / Engine Density. A possible broad mismatch requires leads of at least 1.25 points in at least three dimensions, at most one opposing lead, and a lead in Burst, Combat Scaling or Engine Density. Both lists need at least 80 resolved cards, no Low confidence, at most 100 supplied cards and resolved counts within 15. Otherwise the judgement is withheld. Incomplete comparisons remain provisional. Reliance, Stank and summed category totals are not overall power scores.

The opponent environment screen follows personal B2/B3 philosophy, not official bracket certification. B2 pressure flags: at least four distinct tutors, three distinct fast noncreature/nonland mana cards, one catalogue combo pattern, or Speed >=3.5 with Burst >=3. B3 thresholds: seven tutors, five fast mana cards, two combo patterns, or Speed >=4.5 with Burst >=4. Three or more flags prompt a possible environment mismatch; fewer prompt review. These are tunable warning thresholds, not calibrated bracket boundaries. Zero flags never establishes legality or suitability. Fast mana dorks are excluded from this screen. Speed is a mana/engine proxy, not a simulated winning turn. Combo prerequisites and interaction still matter.

Threats rank by severity, then coverage shortfall; a well-covered major threat remains visible. Evidence uses the strongest contribution per card across related categories. Answers retain their applicability and timing caveats. No safe catalogue recommendation despite weak coverage must explicitly leave the gap unresolved. No resolved threat evidence must never produce a reassuring verdict.

## Opponent profiles (ADR 0004, issue #27)
Built-in profiles come from `profiles.json` and are read-only; **Duplicate to edit** makes an editable copy. Users can create, edit, rename and delete their own profiles on the device. A profile has a unique name (1–60 characters, not a built-in name), a description, per-axis weights for the known matchup axes and up to 12 display-only tendencies. Every multiplier is clamped to between 1.00 and 1.15 (`profile_max`), so a profile can only raise the weight of a threat evidenced in the opponent's list, never invent or lower one.

User profiles are stored as one array under the `profiles` key of the IndexedDB `meta` store; profile edits bump the library revision, so changes-since-export covers them. Library exports are version 2 and carry profiles. Importing a version 2 backup replaces decks and profiles together in one transaction; importing a version 1 backup replaces decks and keeps the device's profiles. The selected profile's weights are sent to the analysis worker and re-validated there. Reports record the profile name and the weights applied, and the Markdown export states them. If a selected or restored profile no longer exists, the selection falls back to no profile. Profiles never leave the device; Scryfall still receives only card names.
