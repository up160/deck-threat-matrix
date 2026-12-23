import { BrowserStore } from "./storage";
import { ScryfallClient } from "./scryfall";
import { analyseDeck } from "../analysis/deckAnalyser";
import { compare, profiles } from "../analysis/matchup";
import { recommend } from "../analysis/recommendations";
import { blast, bracketAdvisory, markdown } from "../analysis/report";
import type { DeckAnalysis, DeckInput, Report } from "../analysis/model";
import { overview } from "../analysis/overview";
import { validateWeights } from "../profiles";
import { comparisonDecks, comparisonGap } from "./comparisons";
const store = new BrowserStore(),
  client = new ScryfallClient(store);
let busy = false;
/** Weights for this analysis: built-ins from configuration, user profiles as sent. */
function profileWeights(
  profile: string,
  supplied: unknown,
): Record<string, number> {
  if (!profile) return {};
  if (typeof profile !== "string" || profile.length > 60)
    throw new Error("Unknown opponent profile.");
  if (Object.hasOwn(profiles.opponents, profile))
    return {
      ...(
        profiles.opponents as Record<
          string,
          { weights: Record<string, number> }
        >
      )[profile].weights,
    };
  if (supplied === undefined) throw new Error("Unknown opponent profile.");
  return validateWeights(supplied);
}
type Input = {
  opponent: DeckInput & { id?: unknown };
  mine: DeckInput;
  environment: "B2" | "B3";
  profile: string;
  profile_weights?: unknown;
};
async function build(
  opponent: DeckAnalysis,
  input: DeckInput,
  env: "B2" | "B3",
  profile: string,
  weights: Record<string, number>,
): Promise<Report> {
  const mine = await analyseDeck(input, client),
    matchup = compare(opponent, mine, profile, weights);
  const result = {
    opponent,
    mine,
    environment: env,
    profile,
    profile_weights: weights,
    matchup,
    recommendations: await recommend(mine, matchup, env, client),
    bracket_advisory: bracketAdvisory(mine),
    generated: new Date().toISOString(),
  };
  const report = { ...result, blast: blast(result), summary: overview(result) };
  return { ...report, markdown: markdown(report) };
}
/** Name suggestions may be asked for while an analysis runs; they queue with it. */
async function suggest(id: number, name: string) {
  try {
    globalThis.postMessage({ id, result: await client.suggest(name) });
  } catch (error) {
    globalThis.postMessage({
      id,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
globalThis.onmessage = async (
  event: MessageEvent<
    | { id: number; suggest: string }
    | { id: number; suggest?: undefined; all: boolean; input: Input }
  >,
) => {
  if (event.data.suggest !== undefined)
    return suggest(event.data.id, event.data.suggest);
  const { id, all, input } = event.data;
  if (busy) {
    globalThis.postMessage({
      id,
      error: "An analysis is already running; please wait.",
    });
    return;
  }
  busy = true;
  try {
    if (input.environment !== "B2" && input.environment !== "B3")
      throw new Error("Unknown environment.");
    const weights = profileWeights(input.profile, input.profile_weights);
    if (!input.opponent.text.trim() || input.opponent.text.length > 60000)
      throw new Error("Opponent list must contain text, up to 60 KB.");
    const library = all ? await store.decks() : [];
    const decks = comparisonDecks(library, input.opponent.id);
    const gap = all ? comparisonGap(library, input.opponent.id) : null;
    if (gap) throw new Error(gap);
    const opponent = await analyseDeck(input.opponent, client);
    if (all) {
      const results = [];
      for (const deck of decks) {
        const report = await build(
          opponent,
          deck,
          input.environment,
          input.profile,
          weights,
        );
        results.push({
          id: deck.id!,
          name: deck.name,
          readiness: report.matchup.readiness,
          confidence: report.mine.confidence.level,
          weakness:
            report.matchup.rows.find((r) =>
              ["Weak", "Critical"].includes(r.status),
            )?.axis || "No major observed gap",
          report,
        });
      }
      results.sort((a, b) => (b.readiness ?? -1) - (a.readiness ?? -1));
      globalThis.postMessage({ id, result: { decks: results } });
    } else {
      if (!input.mine.text.trim() || input.mine.text.length > 60000)
        throw new Error("Your deck list must contain text, up to 60 KB.");
      globalThis.postMessage({
        id,
        result: await build(
          opponent,
          input.mine,
          input.environment,
          input.profile,
          weights,
        ),
      });
    }
  } catch (error) {
    globalThis.postMessage({
      id,
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    busy = false;
  }
};
