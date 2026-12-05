import type { Request, Response } from "express";
import { enqueue } from "../session/store.js";

const SESSION_ID = /^[a-f0-9]{64}$/;

export function clientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || "local";
}

export function rejectLimited(res: Response): void {
  res.setHeader("Retry-After", "60");
  res.status(429).json({ error: "rate_limited" });
}

export function requireSessionId(id: string, res: Response): boolean {
  if (SESSION_ID.test(id)) return true;
  res.status(400).json({ error: "invalid_session" });
  return false;
}

export function runSerialized(
  res: Response,
  id: string,
  task: () => Promise<{ status: number; body: unknown }>,
  failure: string,
): void {
  enqueue(id, task)
    .then((result) => {
      if (!res.headersSent) res.status(result.status).json(result.body);
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.name : failure);
      if (!res.headersSent) res.status(500).json({ error: failure });
    });
}
