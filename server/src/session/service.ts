import type { TutorModel } from "../ai/types.js";
import { recommendationWording, coachWording } from "../ai/wording.js";
import { assessSubmission, type Marks, type Verdict } from "../assess/claims.js";
import { decideAction } from "../assess/decide.js";
import { toPublicSession } from "./serialize.js";
import type { SessionStore } from "./store.js";
import type { Session, StoredResponse } from "./types.js";

export interface TurnInput {
  message: string;
  proposedIndex: number | null;
  marks: Marks | null;
  idempotencyKey: string;
}

function remember(session: Session, key: string, value: StoredResponse): void {
  session.idempotency.set(key, value);
  while (session.idempotency.size > 8) {
    const oldest = session.idempotency.keys().next().value;
    if (oldest === undefined || oldest === key) break;
    session.idempotency.delete(oldest);
  }
}

function envelope(session: Session, status = 200): StoredResponse {
  return { status, body: { session: toPublicSession(session) } };
}

async function ensureRecommendation(session: Session, model: TutorModel | null, verdict: Verdict | null): Promise<void> {
  if (session.recommendation || !session.outcome) return;
  const wording = await recommendationWording(model, {
    outcome: session.outcome,
    misconception: verdict?.misconception ?? "none",
    hintsUsed: session.hintsUsed,
    clarificationUsed: session.clarificationUsed,
    repair: false,
  });
  session.recommendation = wording.recommendation;
  session.recommendationSource = wording.source;
}

export async function createSession(store: SessionStore): Promise<StoredResponse> {
  const session = store.create();
  if (!session) return { status: 503, body: { error: "busy" } };
  return { status: 201, body: { session: toPublicSession(session) } };
}

export async function readSession(store: SessionStore, id: string): Promise<StoredResponse> {
  const session = store.get(id);
  if (!session) return { status: 404, body: { error: "session_not_found" } };
  return envelope(session);
}

export async function resetSession(store: SessionStore, id: string): Promise<StoredResponse> {
  store.delete(id);
  return createSession(store);
}

export async function revealSolution(store: SessionStore, model: TutorModel | null, id: string): Promise<StoredResponse> {
  const session = store.get(id);
  if (!session) return { status: 404, body: { error: "session_not_found" } };
  if (session.status === "completed" && session.outcome && session.outcome !== "getting_started") {
    session.solutionVisible = true;
    await ensureRecommendation(session, model, null);
    return envelope(session);
  }
  if (session.status === "completed") {
    session.solutionVisible = true;
    await ensureRecommendation(session, model, null);
    return envelope(session);
  }
  session.status = "completed";
  session.outcome = "getting_started";
  session.terminalReason = "revealed";
  session.solutionVisible = true;
  session.latest = {
    source: "server",
    action: "reveal",
    message: "The worked solution is now on the array. Follow each bound change, then try the search again from a blank page.",
    hint: null,
    clarification: null,
    misconception: "missing_trace",
    verdict: "solution_request",
  };
  await ensureRecommendation(session, model, null);
  return envelope(session);
}

export async function submitTurn(
  store: SessionStore,
  model: TutorModel | null,
  id: string,
  input: TurnInput,
): Promise<StoredResponse> {
  const session = store.get(id);
  if (!session) return { status: 404, body: { error: "session_not_found" } };
  const cached = session.idempotency.get(input.idempotencyKey);
  if (cached) return cached;
  if (session.status === "completed" || session.turnCount >= 3) {
    const closed = { status: 409, body: { error: "run_complete", session: toPublicSession(session) } };
    remember(session, input.idempotencyKey, closed);
    return closed;
  }

  const verdict = assessSubmission({
    message: input.message,
    proposedIndex: input.proposedIndex,
    marks: input.marks,
  });
  const decision = decideAction(
    {
      turnCount: session.turnCount,
      hintsUsed: session.hintsUsed,
      clarificationUsed: session.clarificationUsed,
      hintCap: session.hintCap,
    },
    verdict,
  );
  const turnNumber = session.turnCount + 1;
  const wording = await coachWording(
    model,
    {
      action: decision.kind,
      hintLevel: decision.hintLevel,
      verdict,
      message: input.message,
      proposedIndex: input.proposedIndex,
      marks: input.marks,
      hintsUsed: session.hintsUsed,
      hintCap: session.hintCap,
      clarificationUsed: session.clarificationUsed,
      turnNumber,
      repair: false,
    },
    decision,
  );

  session.turnCount = turnNumber;
  if (decision.spendHint && decision.hintLevel) {
    session.hintsUsed += 1;
  }
  if (decision.spendClarification) {
    session.clarificationUsed = true;
    session.hintCap = 1;
  }
  if (decision.outcome) {
    session.status = "completed";
    session.outcome = decision.outcome;
    session.terminalReason = decision.terminalReason;
  }
  session.solutionVisible = decision.revealSolution;
  const coach = {
    source: wording.source,
    action: decision.kind,
    message: wording.message,
    hint: decision.kind === "hint" ? wording.hint : null,
    clarification: decision.kind === "clarify" ? wording.clarification : null,
    misconception: wording.misconception,
    verdict: verdict.category,
  };
  session.latest = coach;
  session.attempts.push({
    turn: turnNumber,
    message: input.message,
    proposedIndex: input.proposedIndex,
    marks: input.marks,
    verdict: verdict.category,
    action: decision.kind,
    coach,
  });
  if (session.status === "completed") {
    await ensureRecommendation(session, model, verdict);
  }

  const result = envelope(session);
  remember(session, input.idempotencyKey, result);
  console.info(
    JSON.stringify({
      event: "turn",
      turn: turnNumber,
      action: decision.kind,
      category: verdict.category,
      source: wording.source,
    }),
  );
  return result;
}
