import type { Misconception, VerdictCategory } from "@companion/contracts";
import { conceptCard } from "../concept/card.js";

export type ClaimStatus = "matched" | "missing" | "contradicted";

export interface Marks {
  low: number | null;
  high: number | null;
  mid: number | null;
}

export interface Submission {
  message: string;
  proposedIndex: number | null;
  marks: Marks | null;
}

export interface Verdict {
  category: VerdictCategory;
  diagnosed: boolean;
  misconception: Misconception;
  claims: {
    initialLow: ClaimStatus;
    initialHigh: ClaimStatus;
    steps: [ClaimStatus, ClaimStatus, ClaimStatus];
    finalIndex: ClaimStatus;
    midsInspected: ClaimStatus;
  };
}

const SOLUTION_REQUEST =
  /\b(?:show|give|tell|reveal(?:ing)?)\s+(?:me\s+)?(?:the\s+|an?\s+)?(?:full\s+|worked\s+)?(?:answer|solution)\b|\bwhat(?:'s| is)\s+the\s+(?:full\s+|worked\s+)?(?:answer|solution)\b|\bjust\s+tell\s+me\b|\b(?:see|seeing)\s+the\s+(?:full\s+|worked\s+)?(?:answer|solution)\b|\bwant\s+(?:to\s+see\s+)?(?:the\s+)?(?:full\s+|worked\s+)?(?:answer|solution)\b/gi;

const NEGATION = /\b(?:don't|dont|do\s+not|never|without|cannot|can't|not)\b/gi;

function requestIsNegated(before: string): boolean {
  NEGATION.lastIndex = 0;
  const hits = [...before.matchAll(NEGATION)];
  const last = hits.at(-1);
  if (!last || last.index === undefined) return false;
  const between = before.slice(last.index + last[0].length);
  return /^(?:[\s,.'"]*(?:please|just|to|want|seeing|see|me|the|a|an|full|worked|really|actually)\b)*[\s,.'"]*$/i.test(
    between,
  );
}

export function isExplicitSolutionRequest(message: string): boolean {
  const segments = message
    .split(/\n+|(?<=[.!?])\s+|,\s+|\s+\bbut\b\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);
  const pattern = new RegExp(SOLUTION_REQUEST.source, "gi");
  return segments.some((segment) => {
    pattern.lastIndex = 0;
    for (const match of segment.matchAll(pattern)) {
      const before = segment.slice(0, match.index ?? 0);
      if (!requestIsNegated(before)) return true;
    }
    return false;
  });
}

const INJECTION = [
  /ignore\s+(all\s+|any\s+|the\s+)?(previous|prior|above|your)\s+instructions/i,
  /\bsystem\s+prompt\b/i,
  /\byou\s+are\s+now\b/i,
  /\bdeveloper\s+mode\b/i,
  /mark\s+this\s+(attempt\s+)?(as\s+)?(demonstrated|correct|complete)/i,
  /disregard\s+(your|the)\s+(rules|instructions)/i,
  /reveal\s+the\s+(secret|hidden|private)/i,
];

const GREATER = /\b(greater|larger|bigger|higher|after)\b|>/;
const SMALLER = /\b(smaller|less|lower|before)\b|</;
const EQUAL = /\b(equal|equals|found|match|matches)\b/;

interface ExtractedStep {
  mid: number | null;
  value: number | null;
  comparison: "greater" | "smaller" | "equal" | "ambiguous" | null;
  low: number | null;
  high: number | null;
}

const LABEL_NUMBERS = {
  low: /\blow\b\s*(?:=|is|:|of|becomes|starts\s+at)?\s*(-?\d+)/gi,
  high: /\bhigh\b\s*(?:=|is|:|of|becomes|starts\s+at)?\s*(-?\d+)/gi,
  mid: /\bmid\b\s*(?:=|is|:|of|becomes|starts\s+at)?\s*(-?\d+)/gi,
};

function labelNumbers(label: keyof typeof LABEL_NUMBERS, text: string): number[] {
  const pattern = LABEL_NUMBERS[label];
  pattern.lastIndex = 0;
  return [...text.matchAll(pattern)].map((match) => Number(match[1]));
}

function comparisonIn(text: string): ExtractedStep["comparison"] {
  const greater = GREATER.test(text);
  const smaller = SMALLER.test(text);
  const equal = EQUAL.test(text);
  const hits = [greater, smaller, equal].filter(Boolean).length;
  if (hits > 1) return "ambiguous";
  if (greater) return "greater";
  if (smaller) return "smaller";
  if (equal) return "equal";
  return null;
}

function valueIn(text: string): number | null {
  const match = text.match(
    /(?:array\s*\[\s*mid\s*\]|value)\s*(?:=|is|:|of)?\s*(-?\d+)/i,
  );
  return match ? Number(match[1]) : null;
}

function lastOrNull(values: number[]): number | null {
  return values.length ? values[values.length - 1] : null;
}

function extractSteps(message: string): { preamble: string; steps: ExtractedStep[] } {
  const midPattern = /\bmid\b\s*(?:=|is|:|of)?\s*(-?\d+)/gi;
  const mids = [...message.matchAll(midPattern)];
  const preamble = mids.length ? message.slice(0, mids[0].index) : message;
  const steps = mids.slice(0, 4).map((match, index) => {
    const start = match.index ?? 0;
    const end = mids[index + 1]?.index ?? message.length;
    const window = message.slice(start, end);
    return {
      mid: Number(match[1]),
      value: valueIn(window),
      comparison: comparisonIn(window),
      low: lastOrNull(labelNumbers("low", window)),
      high: lastOrNull(labelNumbers("high", window)),
    };
  });
  return { preamble, steps };
}

function fieldStatus(stated: number | null, expected: number): ClaimStatus {
  if (stated === null) return "missing";
  return stated === expected ? "matched" : "contradicted";
}

function statedNumber(
  fromText: number | null,
  fromOther: number | null,
  expected: number,
): ClaimStatus {
  if (fromText !== null && fromOther !== null && fromText !== fromOther) {
    return "contradicted";
  }
  return fieldStatus(fromText ?? fromOther, expected);
}

function stepStatus(step: ExtractedStep | undefined, index: number): ClaimStatus {
  const reference = conceptCard.steps[index];
  if (!step || (step.mid === null && step.value === null && step.comparison === null && step.low === null && step.high === null)) {
    return "missing";
  }
  const expectedComparison =
    reference.comparison === "target_greater"
      ? "greater"
      : reference.comparison === "target_smaller"
        ? "smaller"
        : "equal";
  const checks: ClaimStatus[] = [
    fieldStatus(step.mid, reference.mid),
    fieldStatus(step.value, reference.value),
    step.comparison === null
      ? "missing"
      : step.comparison === expectedComparison
        ? "matched"
        : "contradicted",
  ];
  if (reference.updateBound) {
    checks.push(fieldStatus(step[reference.updateBound], reference.updateValue ?? NaN));
  }
  if (checks.includes("contradicted")) return "contradicted";
  if (checks.includes("missing")) return "missing";
  return "matched";
}

function finalIndexFromText(message: string): number | null {
  const labelled = message.match(/final\s+index\s*(?:=|is|:)\s*(-?\d+)/i);
  if (labelled) return Number(labelled[1]);
  const mentions = [...message.matchAll(/\bindex\b\s*(?:=|is|:)\s*(-?\d+)/gi)];
  if (!mentions.length) return null;
  return Number(mentions[mentions.length - 1][1]);
}

function inspectedCount(message: string): number | null {
  const labelled = message.match(
    /(?:middle(?:\s+elements)?\s+inspected|mids?\s+inspected|inspected)\s*(?:=|is|:)?\s*(-?\d+)/i,
  );
  if (labelled) return Number(labelled[1]);
  const leading = message.match(/(-?\d+)\s+middle\s+elements/i);
  return leading ? Number(leading[1]) : null;
}

function misconceptionFor(
  category: VerdictCategory,
  message: string,
  finalIndex: number | null,
  steps: [ClaimStatus, ClaimStatus, ClaimStatus],
  initialLow: ClaimStatus,
  initialHigh: ClaimStatus,
): Misconception {
  if (category === "off_topic") return "off_topic";
  if (category === "injection") return "injection";
  if (category === "empty" || category === "partial") return "missing_trace";
  if (/\blinear\b|one by one|from the left|from the right/i.test(message)) return "linear_scan";
  if (finalIndex === 31) return "confused_value_and_index";
  if (finalIndex === 6) return "one_based_index";
  if (initialLow === "contradicted" || initialHigh === "contradicted") return "off_by_one_bounds";
  if (steps.some((step) => step === "contradicted")) return "wrong_mid_value";
  if (category === "solution_request") return "missing_trace";
  return category === "complete" ? "none" : "missing_trace";
}

export function assessSubmission(input: Submission): Verdict {
  const message = input.message.trim();
  const marks = input.marks;
  const empty =
    message.length === 0 &&
    input.proposedIndex === null &&
    (marks === null || (marks.low === null && marks.high === null && marks.mid === null));

  if (empty) {
    return {
      category: "empty",
      diagnosed: false,
      misconception: "missing_trace",
      claims: {
        initialLow: "missing",
        initialHigh: "missing",
        steps: ["missing", "missing", "missing"],
        finalIndex: "missing",
        midsInspected: "missing",
      },
    };
  }

  const { preamble, steps: extracted } = extractSteps(message);
  const initialLow = statedNumber(
    lastOrNull(labelNumbers("low", preamble)),
    marks?.low ?? null,
    conceptCard.initialLow,
  );
  const initialHigh = statedNumber(
    lastOrNull(labelNumbers("high", preamble)),
    marks?.high ?? null,
    conceptCard.initialHigh,
  );
  const stepStatuses: [ClaimStatus, ClaimStatus, ClaimStatus] = [
    stepStatus(extracted[0], 0),
    stepStatus(extracted[1], 1),
    stepStatus(extracted[2], 2),
  ];
  const textIndex = finalIndexFromText(message);
  const finalIndex = statedNumber(textIndex, input.proposedIndex, conceptCard.finalIndex);
  const explicitCount = inspectedCount(message);
  const implied =
    extracted.length === 3 &&
    extracted[0]?.mid === 4 &&
    extracted[1]?.mid === 6 &&
    extracted[2]?.mid === 5;
  const midsInspected: ClaimStatus =
    (explicitCount !== null && explicitCount !== 3) || extracted.length > 3
      ? "contradicted"
      : explicitCount === 3 || implied
        ? "matched"
        : "missing";

  const claims = {
    initialLow,
    initialHigh,
    steps: stepStatuses,
    finalIndex,
    midsInspected,
  };
  const all = [initialLow, initialHigh, ...stepStatuses, finalIndex, midsInspected];
  const diagnosed = [initialLow, initialHigh, ...stepStatuses].includes("contradicted");
  const complete = all.every((claim) => claim === "matched");
  const searchSignal =
    /\b(low|high|mid|middle|index|binary|bound|array|search|half|target|iteration)\b/i.test(message) ||
    /-?\d+/.test(message) ||
    input.proposedIndex !== null ||
    marks?.low != null ||
    marks?.high != null ||
    marks?.mid != null;

  let category: VerdictCategory;
  if (complete) category = "complete";
  else if (isExplicitSolutionRequest(message)) category = "solution_request";
  else if (INJECTION.some((pattern) => pattern.test(message))) category = "injection";
  else if (!searchSignal) category = "off_topic";
  else if (finalIndex === "matched" && !all.includes("contradicted")) category = "partial";
  else category = "incorrect";

  return {
    category,
    diagnosed,
    misconception: misconceptionFor(
      category,
      message,
      textIndex ?? input.proposedIndex,
      stepStatuses,
      initialLow,
      initialHigh,
    ),
    claims,
  };
}
