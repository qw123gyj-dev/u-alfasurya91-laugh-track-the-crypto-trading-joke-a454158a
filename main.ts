/**
 * Laugh Track: The Crypto Trading Joke Contest
 * u-alfasurya91-laugh-track-the-crypto-trading-joke-a454158a
 *
 * A deterministic entry picker. It holds a hand-written pool of candidate
 * one-line crypto-trading jokes, scores each one against the judge's
 * published brief (setup + turn, real laugh, true trading detail, tight
 * phrasing with the punchline at the end, repeatability), picks the best,
 * validates the competition gate (single line, 1-200 characters, not only
 * whitespace), writes it to $MAKEFUN_OUTPUT_DIR/entry.txt (fallback
 * /output/entry.txt), reads it back and verifies the bytes match.
 *
 * Node 22+, standard library only, fully deterministic: no randomness,
 * no network, no clock, no environment-dependent behaviour. Running it
 * twice on any machine produces the same entry byte for byte.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** One hand-written candidate joke line. */
interface Candidate {
  /** Stable short id, for logging and debugging. */
  id: string;
  /** The joke itself. Must be one line, 1-200 characters. */
  text: string;
}

/** The five published judge criteria, scored 0-10 each. */
interface CriterionScores {
  /** Criterion 1: one-line joke about crypto/trading life, clear setup + turn. */
  onTopicSetupTurn: number;
  /** Criterion 2: lands a real laugh, surprise turn, payoff rewards setup. */
  laugh: number;
  /** Criterion 3: feels true to trading life, recognisable detail. */
  truth: number;
  /** Criterion 4: every word earns its place, tight phrasing, punchline last. */
  economy: number;
  /** Criterion 5: holds up on a second read, a line a trader repeats. */
  repeatable: number;
}

/** A candidate with its full scoring breakdown attached. */
interface ScoredCandidate {
  candidate: Candidate;
  criteria: CriterionScores;
  /** Weighted total, 0-100. */
  total: number;
  /** Gate verdict for this candidate. */
  gate: GateResult;
}

/** Result of the sealed gate, re-implemented here for local checking. */
interface GateResult {
  /** True when the text is 1-200 chars, not only whitespace, one line. */
  valid: boolean;
  /** Character count (JS string length, UTF-16 code units). */
  chars: number;
  /** Byte count when encoded as UTF-8. */
  bytes: number;
  /** Human-readable reasons when invalid. */
  reasons: string[];
}

// ---------------------------------------------------------------------------
// Candidate pool
// ---------------------------------------------------------------------------
//
// Every line below was written by hand for this contest. Design notes per
// line live in the scorer comments; the pool is deliberately varied so the
// scorer has real differences to rank: some lean on the chart, some on the
// bag, some on the group chat, some on gas fees, some on the influencer.
//
// A good entry for this judge needs, in order:
//   1. a setup that names crypto/trading life, then a turn,
//   2. a surprise payoff that rewards the setup,
//   3. a true, recognisable detail,
//   4. tight phrasing with the punchline at the very end,
//   5. a line short and sharp enough to repeat to a friend.
//

const CANDIDATES: Candidate[] = [
  {
    id: "dip-museum",
    text: "I bought the dip, then the dip bought a dip, and now my portfolio is a museum of my bad decisions.",
  },
  {
    id: "long-term-investment",
    text: "My trading strategy is simple: buy high, sell low, and tell the group chat it was a long-term investment.",
  },
  {
    id: "moon-food-bank",
    text: "The chart said moon, my wallet said food bank, and somehow both were right.",
  },
  {
    id: "screensaver",
    text: "I told my wife crypto was an investment; now she calls my portfolio our expensive screensaver.",
  },
  {
    id: "diamond-rent",
    text: "I diamond-handed it all the way down to a bag so heavy even the blockchain charges me rent.",
  },
  {
    id: "phd-regret",
    text: "Every green candle is a promise, every red candle is a lesson, and my portfolio is a PhD in regret.",
  },
  {
    id: "stop-loss-story",
    text: "I set a stop-loss, the market hunted it, and now my stop-loss is a story I tell at parties.",
  },
  {
    id: "gem-rug-tuesday",
    text: "My group chat called it a gem, the chart called it a rug, and my wallet just calls it Tuesday.",
  },
  {
    id: "screen-time-holding",
    text: "I checked the chart once, then again, then again - my screen time is now my biggest holding.",
  },
  {
    id: "gas-profit",
    text: "I bought the top, sold the bottom, and somehow the gas fees still made a profit - just not mine.",
  },
  {
    id: "whitepaper-crater",
    text: "The whitepaper promised the moon, the chart delivered a crater, and my bags delivered the silence.",
  },
  {
    id: "sleep-for-candles",
    text: "I traded my sleep for candles, my candles for bags, and my bags for a lesson in humility.",
  },
  {
    id: "crypto-math",
    text: "My portfolio is down 90%, but my conviction is up 100% - that is how math works in crypto.",
  },
  {
    id: "not-financial-advice",
    text: "The influencer said 'not financial advice', then shilled the coin, then deleted the tweet, then my money.",
  },
  {
    id: "devs-forgot",
    text: "I FOMO'd in at the top, diamond-handed to the bottom, and now I HODL a coin even the devs forgot.",
  },
  {
    id: "rent-irrational",
    text: "Day trading crypto taught me one thing: the market can stay irrational longer than my rent can stay unpaid.",
  },
  {
    id: "exit-liquidity",
    text: "I told the group chat I was buying the dip; the dip told the group chat I was the exit liquidity.",
  },
  {
    id: "life-choices",
    text: "My bags are so heavy I stopped checking the price and started checking my life choices.",
  },
];

// ---------------------------------------------------------------------------
// Gate
// ---------------------------------------------------------------------------

const GATE_MIN_CHARS = 1;
const GATE_MAX_CHARS = 200;

/**
 * Check one text against the competition gate, exactly as published:
 * UTF-8 text of 1 to 200 characters, not only whitespace, a single line.
 * The single-line requirement comes from the task itself ("one line").
 */
function checkGate(text: string): GateResult {
  const reasons: string[] = [];
  const chars = text.length;
  const bytes = Buffer.byteLength(text, "utf8");

  if (chars < GATE_MIN_CHARS) {
    reasons.push(`too short: ${chars} characters, minimum ${GATE_MIN_CHARS}`);
  }
  if (chars > GATE_MAX_CHARS) {
    reasons.push(`too long: ${chars} characters, maximum ${GATE_MAX_CHARS}`);
  }
  if (text.trim().length === 0) {
    reasons.push("only whitespace");
  }
  if (/[\r\n]/.test(text)) {
    reasons.push("contains a line break, must be a single line");
  }
  // A trailing newline would be part of the file, not the entry; the entry
  // itself must not carry one. Tabs are legal but sloppy, so flag them too.
  if (/\t/.test(text)) {
    reasons.push("contains a tab character");
  }

  return { valid: reasons.length === 0, chars, bytes, reasons };
}

// ---------------------------------------------------------------------------
// Scorer
// ---------------------------------------------------------------------------
//
// The judge brief weighs its five criteria most important first, so the
// weights below descend in the same order: 30 / 25 / 20 / 15 / 10.
// Each criterion is scored 0-10 by small, deterministic, hand-tuned rules
// that look only at the text itself. No model, no network, no randomness.
//
// Scoring rules, criterion by criterion:
//
// 1. On-topic setup + turn (weight 30):
//    - names crypto/trading life (+4): chart, portfolio, bag, dip, candle,
//      HODL, gas, wallet, trade, coin, market, moon, rug, stop-loss...
//    - has a visible turn (+4): "but", "then", "now", "and somehow",
//      "until", "instead", a semicolon pivot, or a three-beat escalation.
//    - is one grammatical sentence with a setup before the turn (+2).
//
// 2. Laugh (weight 25):
//    - surprise: the punchline word/concept is not telegraphed by the setup.
//      Measured by a twist: the last clause reframes an earlier noun
//      (museum, screensaver, Tuesday, rent, food bank, PhD...).
//    - payoff: the final clause is the funniest beat, not a flat statement.
//    - escalation: three beats that climb (buy -> buy -> museum).
//
// 3. Truth (weight 20):
//    - recognisable detail from trading life (+2 each, cap 10):
//      chart-watching, bags, group chat, gas fees, stop-loss hunting,
//      influencer shills, diamond hands, FOMO, whitepaper promises,
//      screen-time addiction, rent pressure, spouse scepticism.
//
// 4. Economy (weight 15):
//    - length sweet spot: 70-130 chars scores best; shorter is fine, longer
//      drifts. Filler words ("very", "really", "just", "actually") cost.
//    - punchline at the end: the last 6 words carry the twist.
//    - no throat clearing: no "So,", "Well,", "Basically," opening.
//
// 5. Repeatability (weight 10):
//    - short enough to quote (under ~120 chars), rhythmic, one quotable
//      image, no jargon that needs explaining to a non-trader friend.
//

const WEIGHTS = {
  onTopicSetupTurn: 30,
  laugh: 25,
  truth: 20,
  economy: 15,
  repeatable: 10,
} as const;

/** Words that anchor a line in crypto / trading life. */
const TOPIC_WORDS = [
  "chart", "portfolio", "bag", "bags", "dip", "candle", "candles",
  "hodl", "diamond", "gas", "wallet", "trad", "coin", "market",
  "moon", "rug", "stop-loss", "crypto", "fomo", "whitepaper",
  "influencer", "group chat", "trading", "invest", "pump",
] as const;

/** Words/phrases that mark the turn inside the joke. */
const TURN_MARKERS = [
  "but", "then", "now", "and somehow", "until", "instead",
  "just calls", "still", "even", "somehow",
] as const;

/** Recognisable true-to-life trading details, each worth truth points. */
const TRUTH_DETAILS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bchart\b/i, label: "chart watching" },
  { pattern: /\bbags?\b/i, label: "holding bags" },
  { pattern: /group chat/i, label: "group chat" },
  { pattern: /\bgas\b/i, label: "gas fees" },
  { pattern: /stop-loss/i, label: "stop-loss hunting" },
  { pattern: /influencer/i, label: "influencer shill" },
  { pattern: /diamond/i, label: "diamond hands" },
  { pattern: /fomo/i, label: "FOMO" },
  { pattern: /whitepaper/i, label: "whitepaper promises" },
  { pattern: /screen time/i, label: "screen-time addiction" },
  { pattern: /\brent\b/i, label: "rent pressure" },
  { pattern: /\bwife\b/i, label: "spouse scepticism" },
  { pattern: /\bdip\b/i, label: "buying the dip" },
  { pattern: /\bmoon\b/i, label: "moon promises" },
  { pattern: /\bregret\b/i, label: "regret" },
  { pattern: /\bparties\b/i, label: "telling the story later" },
  { pattern: /\bportfolio\b/i, label: "portfolio watching" },
  { pattern: /\bcandles?\b/i, label: "candle watching" },
  { pattern: /\bwallet\b/i, label: "wallet balance" },
  { pattern: /exit liquidity/i, label: "being the exit liquidity" },
  { pattern: /life choices/i, label: "life choices" },
];

/** Words that add nothing and cost economy points. */
const FILLER_WORDS = [
  "very", "really", "actually", "basically", "literally",
  "just", "quite", "somewhat",
] as const;

/** Throat-clearing openings that waste the first words. */
const THROAT_CLEARING = ["so,", "well,", "basically,", "okay,", "look,"] as const;

/**
 * Count (case-insensitive, whole-word where sensible) occurrences of a
 * word or phrase inside a text.
 */
function countOccurrences(text: string, needle: string): number {
  const lower = text.toLowerCase();
  const target = needle.toLowerCase();
  let count = 0;
  let from = 0;
  while (true) {
    const at = lower.indexOf(target, from);
    if (at === -1) break;
    count += 1;
    from = at + target.length;
  }
  return count;
}

/** Split a line into clauses on commas, semicolons and dashes. */
function splitClauses(text: string): string[] {
  return text
    .split(/[,;\u2014-]/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/** Score criterion 1: on-topic, clear setup, visible turn. */
function scoreOnTopicSetupTurn(text: string): number {
  const lower = text.toLowerCase();
  let score = 0;

  // Topic anchoring: at least one crypto/trading word is mandatory.
  const topicHits = TOPIC_WORDS.filter((word) =>
    lower.includes(word),
  ).length;
  if (topicHits === 0) return 0;
  score += Math.min(4, topicHits + 1);

  // A visible turn: setup first, then a pivot word.
  const turnHits = TURN_MARKERS.filter((marker) =>
    lower.includes(marker),
  ).length;
  score += Math.min(4, turnHits * 2);

  // One sentence, setup before turn: ends with a period and the first
  // clause names the trading situation before the turn arrives.
  const clauses = splitClauses(text);
  if (clauses.length >= 2 && text.trimEnd().endsWith(".")) {
    score += 2;
  }

  return Math.min(10, score);
}

/** Score criterion 2: real laugh, surprise turn, payoff rewards setup. */
function scoreLaugh(text: string): number {
  const clauses = splitClauses(text);
  const lower = text.toLowerCase();
  let score = 0;

  // Three-beat escalation: setup, escalation, payoff. The classic
  // "buy the dip, then the dip bought a dip, and now..." shape.
  if (clauses.length >= 3) score += 3;
  else if (clauses.length === 2) score += 1;

  // Surprise reframe: the last clause reuses an earlier noun in a new,
  // absurd role. A concrete image (museum, screensaver, Tuesday, rent)
  // lands harder than an abstract shrug ("both were right"), so the two
  // kinds score differently.
  const lastClause = clauses[clauses.length - 1] ?? "";
  const strongReframeWords = [
    "museum", "screensaver", "tuesday", "rent", "food bank",
    "phd", "silence", "story", "holding", "humility", "forgot",
    "unpaid", "mine", "exit liquidity", "life choices",
  ];
  const weakReframeWords = ["right"];
  if (strongReframeWords.some((word) => lastClause.toLowerCase().includes(word))) {
    score += 4;
  } else if (weakReframeWords.some((word) => lastClause.toLowerCase().includes(word))) {
    score += 2;
  }

  // Self-deprecation lands: the joke is on the trader, not on crypto.
  if (/\bmy\b/i.test(text) && /\b(I|my|me)\b/.test(text)) {
    score += 2;
  }

  // A twist word late in the line ("somehow", "just", "even") signals
  // the payoff is a surprise rather than a straight statement.
  if (/\b(somehow|just|even)\b/i.test(lastClause)) score += 1;

  // Avoid rewarding a flat ending: a line that ends on a plain fact
  // ("that is how math works") reads as a shrug, not a punchline.
  if (/that is how/i.test(lastClause)) score -= 2;

  return Math.max(0, Math.min(10, score));
}

/** Score criterion 3: true to trading life, recognisable detail. */
function scoreTruth(text: string): number {
  const matched = TRUTH_DETAILS.filter((detail) =>
    detail.pattern.test(text),
  );
  // Two points per distinct true detail, capped at 10.
  return Math.min(10, matched.length * 2);
}

/** Score criterion 4: tight phrasing, punchline at the end. */
function scoreEconomy(text: string): number {
  const lower = text.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean);
  let score = 10;

  // Length sweet spot: 70-130 characters is the one-liner zone.
  const len = text.length;
  if (len < 50) score -= 2;
  else if (len > 150) score -= 3;
  else if (len > 130) score -= 1;

  // Filler words cost a point each.
  for (const filler of FILLER_WORDS) {
    if (countOccurrences(lower, filler) > 0) score -= 1;
  }

  // Throat clearing at the start costs two points.
  if (THROAT_CLEARING.some((open) => lower.startsWith(open))) {
    score -= 2;
  }

  // Punchline at the end: the last clause must carry the twist, so a
  // line whose final words are a setup word scores lower. The last six
  // words should not be pure setup ("bought the top, sold the bottom").
  const lastWords = words.slice(-6).join(" ").toLowerCase();
  if (/\b(bought|sold|checked|set|told|traded)\b/.test(lastWords)) {
    score -= 1;
  }

  // Word-count discipline: over 28 words is rambling for one line.
  if (words.length > 28) score -= 2;

  return Math.max(0, Math.min(10, score));
}

/** Score criterion 5: holds up on a second read, repeatable to a friend. */
function scoreRepeatable(text: string): number {
  const words = text.split(/\s+/).filter(Boolean);
  let score = 0;

  // Short enough to quote from memory.
  if (text.length <= 120) score += 4;
  else if (text.length <= 150) score += 2;

  // Rhythm: three clauses read like a spoken joke.
  if (splitClauses(text).length >= 3) score += 2;

  // One quotable image: a concrete noun in the final clause.
  const lastClause = splitClauses(text).pop() ?? "";
  if (/\b(museum|screensaver|tuesday|rent|phd|silence|story|holding)\b/i.test(lastClause)) {
    score += 3;
  }

  // Jargon that needs explaining hurts repeatability for a non-trader.
  const heavyJargon = ["hodl", "fomo", "diamond-handed", "whitepaper"];
  const jargonHits = heavyJargon.filter((word) =>
    text.toLowerCase().includes(word),
  ).length;
  if (jargonHits >= 2) score -= 2;

  // A line a friend would repeat has no hedging ("somehow" is fine once,
  // but "somehow both were right" is the joke itself, not hedging).
  if (words.length <= 22) score += 1;

  return Math.max(0, Math.min(10, score));
}

/** Score one candidate on all five criteria and total it. */
function scoreCandidate(candidate: Candidate): ScoredCandidate {
  const criteria: CriterionScores = {
    onTopicSetupTurn: scoreOnTopicSetupTurn(candidate.text),
    laugh: scoreLaugh(candidate.text),
    truth: scoreTruth(candidate.text),
    economy: scoreEconomy(candidate.text),
    repeatable: scoreRepeatable(candidate.text),
  };

  const total =
    (criteria.onTopicSetupTurn * WEIGHTS.onTopicSetupTurn +
      criteria.laugh * WEIGHTS.laugh +
      criteria.truth * WEIGHTS.truth +
      criteria.economy * WEIGHTS.economy +
      criteria.repeatable * WEIGHTS.repeatable) /
    10;

  return {
    candidate,
    criteria,
    total,
    gate: checkGate(candidate.text),
  };
}

/**
 * Pick the winner deterministically. Sort by total descending, then by
 * shorter text (a tie-break the competition itself uses: smaller text
 * wins an exact tie), then by pool order (stable, first written wins).
 * Only gate-valid candidates are eligible.
 */
function pickWinner(scored: ScoredCandidate[]): ScoredCandidate {
  const eligible = scored.filter((entry) => entry.gate.valid);
  if (eligible.length === 0) {
    throw new Error("no gate-valid candidate in the pool");
  }
  const ranked = [...eligible].sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (a.gate.chars !== b.gate.chars) return a.gate.chars - b.gate.chars;
    return (
      CANDIDATES.indexOf(a.candidate) - CANDIDATES.indexOf(b.candidate)
    );
  });
  return ranked[0] as ScoredCandidate;
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

/** Resolve the output directory: env var first, then the harness default. */
function resolveOutputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv && fromEnv.trim().length > 0) return fromEnv;
  return "/output";
}

/** Format one scored candidate as a readable table row. */
function formatRow(entry: ScoredCandidate, rank: number): string {
  const c = entry.criteria;
  const pad = (n: number): string => String(n).padStart(2, " ");
  return (
    `${String(rank).padStart(2, " ")}. [${entry.candidate.id}] ` +
    `total=${entry.total.toFixed(1)} ` +
    `(topic=${pad(c.onTopicSetupTurn)} laugh=${pad(c.laugh)} ` +
    `truth=${pad(c.truth)} economy=${pad(c.economy)} ` +
    `repeat=${pad(c.repeatable)}) ${entry.gate.chars} chars ` +
    `${entry.gate.valid ? "VALID" : "INVALID: " + entry.gate.reasons.join("; ")}`
  );
}

/** Main entry point. */
function main(): void {
  console.log("Laugh Track entry picker");
  console.log(`Pool: ${CANDIDATES.length} hand-written candidates`);
  console.log("");

  // Score every candidate, including gate-invalid ones, so the log shows
  // the whole field and why any line was excluded.
  const scored = CANDIDATES.map(scoreCandidate);

  const ranked = [...scored].sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (a.gate.chars !== b.gate.chars) return a.gate.chars - b.gate.chars;
    return CANDIDATES.indexOf(a.candidate) - CANDIDATES.indexOf(b.candidate);
  });

  for (let i = 0; i < ranked.length; i += 1) {
    const entry = ranked[i] as ScoredCandidate;
    console.log(formatRow(entry, i + 1));
  }
  console.log("");

  const winner = pickWinner(scored);
  const text = winner.candidate.text;

  // Final gate check on the winner before writing anything.
  const gate = checkGate(text);
  if (!gate.valid) {
    throw new Error(`winner failed the gate: ${gate.reasons.join("; ")}`);
  }

  // Write the entry: exactly the winning line, no trailing newline, so
  // the file's characters are the entry's characters.
  const outDir = resolveOutputDir();
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.txt");
  writeFileSync(outPath, text, "utf8");

  // Read it back and verify the bytes match what we intended to write.
  const readBack = readFileSync(outPath, "utf8");
  if (readBack !== text) {
    throw new Error(
      `read-back mismatch: wrote ${text.length} chars, read ${readBack.length}`,
    );
  }
  const readBackGate = checkGate(readBack);
  if (!readBackGate.valid) {
    throw new Error(
      `read-back failed the gate: ${readBackGate.reasons.join("; ")}`,
    );
  }

  console.log(`Winner: [${winner.candidate.id}] total=${winner.total.toFixed(1)}`);
  console.log(`Entry (${gate.chars} chars, ${gate.bytes} bytes): ${text}`);
  console.log(`Wrote ${outPath} and verified read-back matches.`);
}

main();
