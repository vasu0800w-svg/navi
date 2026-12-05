import type { Misconception, TutorProposal } from "@companion/contracts";
import type { ActionKind } from "@companion/contracts";
import type { Verdict } from "../assess/claims.js";

export interface CoachInput {
  action: ActionKind;
  hintLevel: 1 | 2 | null;
  verdict: Verdict;
  message: string;
  proposedIndex: number | null;
  marks: { low: number | null; high: number | null; mid: number | null } | null;
  hintsUsed: number;
  hintCap: 1 | 2;
  clarificationUsed: boolean;
  turnNumber: number;
  repair: boolean;
}

export interface RecommendInput {
  outcome: "demonstrated_understanding" | "developing" | "getting_started";
  misconception: Misconception;
  hintsUsed: number;
  clarificationUsed: boolean;
  repair: boolean;
}

export interface TutorModel {
  coach(input: CoachInput): Promise<TutorProposal>;
  recommend(input: RecommendInput): Promise<{ recommendation: string }>;
}
