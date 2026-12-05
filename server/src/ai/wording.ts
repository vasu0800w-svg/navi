import {
  RecommendationSchema,
  TutorProposalSchema,
  type ActionKind,
  type CoachTurn,
  type Misconception,
  type Outcome,
} from "@companion/contracts";
import type { Decision } from "../assess/decide.js";
import { fallbackCoach, fallbackRecommendation, oneSentence } from "./fallback.js";
import { leaks } from "./leak.js";
import type { CoachInput, RecommendInput, TutorModel } from "./types.js";

export async function coachWording(
  model: TutorModel | null,
  input: CoachInput,
  decision: Decision,
): Promise<Pick<CoachTurn, "source" | "message" | "hint" | "clarification" | "misconception">> {
  const fallback = {
    source: "fallback" as const,
    misconception: input.verdict.misconception,
    ...fallbackCoach(decision.kind, decision.hintLevel),
  };
  if (!model) return fallback;

  let repair = false;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const proposal = TutorProposalSchema.parse(await model.coach({ ...input, repair }));
      const hintText = proposal.hint?.text ?? "";
      const clarification = proposal.clarification ?? "";
      const combined = [proposal.message, hintText, clarification].filter(Boolean).join("\n");
      const levelOk = decision.kind !== "hint" || proposal.hint?.level === decision.hintLevel;
      if (!levelOk || leaks(combined, decision.kind)) {
        repair = true;
        continue;
      }
      return {
        source: "model",
        misconception: proposal.misconception ?? input.verdict.misconception,
        message: proposal.message,
        hint: decision.kind === "hint" && proposal.hint ? { level: proposal.hint.level, text: proposal.hint.text } : null,
        clarification: decision.kind === "clarify" ? proposal.clarification ?? proposal.message : null,
      };
    } catch (error) {
      console.warn(`Tutor model failed: ${error instanceof Error ? error.name : "error"}`);
      if (error instanceof Error && /timed out|timeout|aborted/i.test(`${error.name} ${error.message}`)) {
        break;
      }
      repair = true;
    }
  }
  return fallback;
}

export async function recommendationWording(
  model: TutorModel | null,
  input: RecommendInput,
): Promise<{ recommendation: string; source: "model" | "fallback" }> {
  const fallback = {
    recommendation: fallbackRecommendation(input.outcome, input.misconception),
    source: "fallback" as const,
  };
  if (!model) return fallback;
  let repair = false;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const proposal = RecommendationSchema.parse(await model.recommend({ ...input, repair }));
      const recommendation = oneSentence(proposal.recommendation);
      if (!recommendation || leaks(recommendation, "hint")) {
        repair = true;
        continue;
      }
      return { recommendation, source: "model" };
    } catch (error) {
      console.warn(`Recommendation model failed: ${error instanceof Error ? error.name : "error"}`);
      repair = true;
    }
  }
  return fallback;
}

export function serverRevealCopy(outcome: Outcome, misconception: Misconception, action: ActionKind): string {
  if (action === "reveal" && outcome === "getting_started") {
    return "The worked solution is now on the array. Follow each bound change, then try the search again from a blank page.";
  }
  if (misconception === "missing_trace") {
    return "Naming the index is only part of the search. The trace is what shows the bounds moving.";
  }
  return "Here is where this run stands.";
}
