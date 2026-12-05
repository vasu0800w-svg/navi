import { PublicSessionSchema, type PublicSession } from "@companion/contracts";
import { publicProblem, workedSolution } from "../concept/card.js";
import type { Session } from "./types.js";

export function toPublicSession(session: Session): PublicSession {
  const sessionView: PublicSession = {
    id: session.id,
    status: session.status,
    outcome: session.outcome,
    terminalReason: session.terminalReason,
    turnCount: session.turnCount,
    turnsRemaining: Math.max(0, 3 - session.turnCount),
    hintsUsed: session.hintsUsed,
    hintsRemaining: Math.max(0, session.hintCap - session.hintsUsed),
    hintCap: session.hintCap,
    clarificationUsed: session.clarificationUsed,
    problem: publicProblem(),
    solution: session.solutionVisible ? workedSolution() : null,
    recommendation: session.recommendation,
    recommendationSource: session.recommendationSource,
    latest: session.latest,
    timeline: session.attempts.map((attempt) => ({
      turn: attempt.turn,
      verdict: attempt.verdict,
      action: attempt.action,
      excerpt: attempt.message.trim().slice(0, 180) || "(blank submission)",
      learner: attempt.message.trim().slice(0, 1000) || "(blank submission)",
      tutorMessage: attempt.coach.message,
      source: attempt.coach.source,
      hint: attempt.coach.hint,
      clarification: attempt.coach.clarification,
    })),
  };
  return PublicSessionSchema.parse(sessionView);
}
