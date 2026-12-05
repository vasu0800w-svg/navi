import type { CoachTurn, Outcome, VerdictCategory } from "@companion/contracts";
import type { Marks } from "../assess/claims.js";

export interface AttemptRecord {
  turn: number;
  message: string;
  proposedIndex: number | null;
  marks: Marks | null;
  verdict: VerdictCategory;
  action: CoachTurn["action"];
  coach: CoachTurn;
}

export interface StoredResponse {
  status: number;
  body: unknown;
}

export interface Session {
  id: string;
  createdAt: number;
  expiresAt: number;
  status: "in_progress" | "completed";
  outcome: Outcome | null;
  terminalReason: "solved" | "exhausted" | "revealed" | null;
  turnCount: number;
  hintsUsed: number;
  hintCap: 1 | 2;
  clarificationUsed: boolean;
  solutionVisible: boolean;
  recommendation: string | null;
  recommendationSource: "model" | "fallback" | null;
  attempts: AttemptRecord[];
  latest: CoachTurn | null;
  idempotency: Map<string, StoredResponse>;
}
