import { randomBytes } from "node:crypto";
import type { Session } from "./types.js";

const TTL_MS = 2 * 60 * 60 * 1000;

export class SessionStore {
  private readonly sessions = new Map<string, Session>();
  private nextSweep = 0;

  constructor(private readonly maxSessions = 2000) {}

  create(): Session | null {
    const now = Date.now();
    this.sweep(now);
    if (this.sessions.size >= this.maxSessions) return null;
    const session: Session = {
      id: randomBytes(32).toString("hex"),
      createdAt: now,
      expiresAt: now + TTL_MS,
      status: "in_progress",
      outcome: null,
      terminalReason: null,
      turnCount: 0,
      hintsUsed: 0,
      hintCap: 2,
      clarificationUsed: false,
      solutionVisible: false,
      recommendation: null,
      recommendationSource: null,
      attempts: [],
      latest: null,
      idempotency: new Map(),
    };
    this.sessions.set(session.id, session);
    return session;
  }

  get(id: string): Session | null {
    const session = this.sessions.get(id);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      this.sessions.delete(id);
      return null;
    }
    return session;
  }

  delete(id: string): void {
    this.sessions.delete(id);
  }

  private sweep(now: number): void {
    if (now < this.nextSweep && this.sessions.size < 500) return;
    this.nextSweep = now + 60_000;
    for (const [id, session] of this.sessions) {
      if (session.expiresAt <= now) this.sessions.delete(id);
    }
  }
}

const tails = new Map<string, Promise<void>>();

export function enqueue<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = tails.get(key) ?? Promise.resolve();
  const run = previous.then(task, task);
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  tails.set(key, tail);
  void tail.finally(() => {
    if (tails.get(key) === tail) tails.delete(key);
  });
  return run;
}
