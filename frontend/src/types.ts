export type Deck = {
  id?: number;
  name: string;
  text: string;
  commander: string;
  bracket: "B2" | "B3";
  owner: string;
  notes: string;
  include_in_comparisons: boolean;
  updated?: string;
};
export type Evidence = {
  card: string;
  quantity: number;
  tags: string[];
  weight: number;
  rules: Record<string, string[]>;
};
export type Score = {
  score: number;
  range: number[];
  contributors: Evidence[];
  description: string;
  threshold: number;
};
export type Card = {
  name: string;
  quantity: number;
  type_line: string;
  cmc: number;
  oracle_text: string;
  tags: Record<string, string[]>;
  card_faces: { name: string; oracle_text: string }[];
};
export type Engine = {
  name: string;
  kind: string;
  explanation: string;
  cards: string[];
  source?: string;
};
export type Analysis = {
  name: string;
  commander: string[];
  supplied: number;
  resolved: number;
  missing: number;
  confidence: { level: string; note: string };
  scores: Record<string, Score>;
  cards: Card[];
  engines: Engine[];
  warnings: string[];
  unmatched: { input: string; quantity: number; reason: string }[];
  normalisations: { input: string; matched: string; method: string }[];
  excluded: string[];
  overview: {
    plan: string[];
    commander_role: string;
    finishers: string[];
    interaction: string[];
    weaknesses: string[];
    lands: number;
    average_mana_value: number;
  };
  range_note: string;
};
export type Answer = {
  card: string;
  weight: number;
  base: number;
  speed_factor: number;
  repeat_factor: number;
  resilience_factor: number;
  breadth_factor: number;
  reason: string;
  limitations: string;
};
export type Row = {
  axis: string;
  threat: number;
  coverage: number;
  status: string;
  weight: number;
  profile_multiplier: number;
  answers: Answer[];
  threat_cards: string[];
  coverage_range: number[];
};
export type Change = {
  add: string;
  reason: string;
  axes: string[];
  targeted_hate: boolean;
  filthy: boolean;
  cut: string | null;
  cut_reason: string;
  provisional: boolean;
  prices: Record<string, string | null>;
  bracket_note: string;
};
export type Overview = {
  verdict: string;
  explanation: string;
  confidence: string;
  power: { title: string; explanation: string; evidence: string[] };
  environment: { title: string; explanation: string; evidence: string[] };
  threats: {
    axis: string;
    why: string;
    cards: string[];
    status: string;
    threat: number;
    coverage: number;
    answers: string[];
    answer_cards: string[];
    pointer: string;
  }[];
  changes: string;
};
export type Report = {
  summary: Overview;
  opponent: Analysis;
  mine: Analysis;
  environment: string;
  profile: string;
  /** Multipliers applied for the selected opponent profile (ADR 0004). */
  profile_weights?: Record<string, number>;
  generated: string;
  matchup: {
    readiness: number | null;
    readiness_range: (number | null)[];
    rows: Row[];
    note: string;
    partial: boolean;
    formula: string;
    pressure: number;
    coverage_ratio: number | null;
    overreaction: { risk: string; advice: string[] };
    version: string;
  };
  recommendations: {
    changes: Change[];
    message: string;
    withheld: string[];
    remaining_gaps?: string[];
  };
  blast: {
    title: string;
    stank: number;
    speed: number;
    resilience: number;
    main: string[];
    problems: string[];
    changes_needed: number;
    note: string;
  };
  markdown: string;
  bracket_advisory: {
    status: string;
    note: string;
    source: string;
    observed_tutors: string[];
    observed_combos: string[];
    game_changers: string[];
    game_changer_metadata_missing: string[];
    extra_turn_candidates: string[];
    mass_land_denial_candidates: string[];
    snapshot: string;
  };
};
