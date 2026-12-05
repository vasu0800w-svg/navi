import type { ActionKind, Outcome, VerdictCategory } from "@companion/contracts";
import type { Verdict } from "./claims.js";

export interface RunCounters {
  turnCount: number;
  hintsUsed: number;
  clarificationUsed: boolean;
  hintCap: 1 | 2;
}

export interface Decision {
  kind: ActionKind;
  hintLevel: 1 | 2 | null;
  outcome: Outcome | null;
  terminalReason: "solved" | "exhausted" | "revealed" | null;
  revealSolution: boolean;
  spendHint: boolean;
  spendClarification: boolean;
}

function closed(kind: ActionKind, outcome: Outcome, terminalReason: Decision["terminalReason"], revealSolution: boolean): Decision {
  return {
    kind,
    hintLevel: null,
    outcome,
    terminalReason,
    revealSolution,
    spendHint: false,
    spendClarification: false,
  };
}

export function decideAction(counters: RunCounters, verdict: Verdict): Decision {
  const nextTurn = counters.turnCount + 1;

  if (verdict.category === "complete") {
    return closed(
      "summary",
      counters.hintsUsed === 0 ? "demonstrated_understanding" : "developing",
      "solved",
      false,
    );
  }

  if (verdict.category === "solution_request") {
    return closed("reveal", "getting_started", "revealed", true);
  }

  if (nextTurn >= 3) {
    return closed("reveal", "getting_started", "exhausted", true);
  }

  if (verdict.category === "off_topic" || verdict.category === "injection") {
    return {
      kind: "redirect",
      hintLevel: null,
      outcome: null,
      terminalReason: null,
      revealSolution: false,
      spendHint: false,
      spendClarification: false,
    };
  }

  if (nextTurn === 1) {
    if (verdict.diagnosed) {
      return hint(1);
    }
    return {
      kind: "clarify",
      hintLevel: null,
      outcome: null,
      terminalReason: null,
      revealSolution: false,
      spendHint: false,
      spendClarification: true,
    };
  }

  return hint(nextHintLevel(counters));
}

function nextHintLevel(counters: RunCounters): 1 | 2 {
  if (counters.clarificationUsed || counters.hintCap === 1 || counters.hintsUsed < 1) return 1;
  return 2;
}

function hint(level: 1 | 2): Decision {
  return {
    kind: "hint",
    hintLevel: level,
    outcome: null,
    terminalReason: null,
    revealSolution: false,
    spendHint: true,
    spendClarification: false,
  };
}

export function isTerminalCategory(category: VerdictCategory): boolean {
  return category === "complete" || category === "solution_request";
}
