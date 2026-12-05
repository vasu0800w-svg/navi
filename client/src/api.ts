import type { PublicSession } from "@companion/contracts";

const SESSION_KEY = "companion.sessionId";

async function read(response: Response): Promise<{ session?: PublicSession; error?: string }> {
  return (await response.json()) as { session?: PublicSession; error?: string };
}

export async function createSession(): Promise<PublicSession> {
  const response = await fetch("/api/sessions", { method: "POST" });
  const body = await read(response);
  if (!body.session) throw new Error(body.error ?? "Could not start a run");
  sessionStorage.setItem(SESSION_KEY, body.session.id);
  return body.session;
}

export async function loadExistingSession(): Promise<PublicSession | null> {
  const existing = sessionStorage.getItem(SESSION_KEY);
  if (!existing) return null;
  const response = await fetch(`/api/sessions/${existing}`);
  if (!response.ok) {
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
  const body = await read(response);
  return body.session ?? null;
}

export async function restoreSession(): Promise<PublicSession> {
  const existing = sessionStorage.getItem(SESSION_KEY);
  if (!existing) return createSession();
  const response = await fetch(`/api/sessions/${existing}`);
  if (response.status === 404) return createSession();
  const body = await read(response);
  if (!body.session) return createSession();
  return body.session;
}

export async function submitTurn(
  id: string,
  payload: {
    message: string;
    proposedIndex: number | null;
    marks: { low: number | null; high: number | null; mid: number | null } | null;
    idempotencyKey: string;
  },
): Promise<PublicSession> {
  const response = await fetch(`/api/sessions/${id}/turns`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": payload.idempotencyKey,
    },
    body: JSON.stringify(payload),
  });
  const body = await read(response);
  if (!body.session) throw new Error(body.error ?? "The turn could not be sent");
  return body.session;
}

export async function showSolution(id: string): Promise<PublicSession> {
  const response = await fetch(`/api/sessions/${id}/solution`, { method: "POST" });
  const body = await read(response);
  if (!body.session) throw new Error(body.error ?? "The solution could not be opened");
  return body.session;
}

export async function startNewRun(id: string): Promise<PublicSession> {
  const response = await fetch(`/api/sessions/${id}/reset`, { method: "POST" });
  const body = await read(response);
  if (!body.session) throw new Error(body.error ?? "The run could not be reset");
  sessionStorage.setItem(SESSION_KEY, body.session.id);
  return body.session;
}
