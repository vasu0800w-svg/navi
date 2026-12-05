import cors from "cors";
import express, { type Request } from "express";
import helmet from "helmet";
import { randomBytes } from "node:crypto";
import path from "node:path";
import type { TutorModel } from "../ai/types.js";
import type { Marks } from "../assess/claims.js";
import {
  createSession,
  readSession,
  resetSession,
  revealSolution,
  submitTurn,
  type TurnInput,
} from "../session/service.js";
import { enqueue, SessionStore } from "../session/store.js";

const createsByIp = new Map<string, number[]>();

function allowCreate(ip: string): boolean {
  const now = Date.now();
  const recent = (createsByIp.get(ip) ?? []).filter((stamp) => now - stamp < 60 * 60 * 1000);
  if (recent.length >= 100) {
    createsByIp.set(ip, recent);
    return false;
  }
  recent.push(now);
  createsByIp.set(ip, recent);
  return true;
}

function integerInRange(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 8 ? value : null;
}

function marksFrom(value: unknown): Marks | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const marks = {
    low: integerInRange(record.low),
    high: integerInRange(record.high),
    mid: integerInRange(record.mid),
  };
  return marks.low === null && marks.high === null && marks.mid === null ? null : marks;
}

function turnInput(req: Request): TurnInput {
  const body = req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : {};
  const header = req.get("Idempotency-Key") ?? "";
  const fromBody = typeof body.idempotencyKey === "string" ? body.idempotencyKey : "";
  return {
    message: typeof body.message === "string" ? body.message.slice(0, 1000) : "",
    proposedIndex: integerInRange(body.proposedIndex),
    marks: marksFrom(body.marks),
    idempotencyKey: (header || fromBody || randomBytes(16).toString("hex")).slice(0, 80),
  };
}

export function createApp(options: { model: TutorModel | null; staticDir?: string }) {
  const store = new SessionStore();
  const app = express();
  app.disable("x-powered-by");
  app.use(
    helmet({
      contentSecurityPolicy: options.staticDir
        ? {
            directives: {
              defaultSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
              fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
              scriptSrc: ["'self'"],
              imgSrc: ["'self'", "data:"],
              connectSrc: ["'self'"],
            },
          }
        : false,
    }),
  );
  app.use(
    cors({
      origin: (process.env.CLIENT_ORIGIN ?? "http://localhost:5173").split(",").map((origin) => origin.trim()),
    }),
  );
  app.use(express.json({ limit: "32kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/sessions", async (req, res) => {
    if (!allowCreate(req.ip ?? "local")) {
      res.status(429).json({ error: "rate_limited" });
      return;
    }
    const result = await createSession(store);
    res.status(result.status).json(result.body);
  });

  app.get("/api/sessions/:id", async (req, res) => {
    const result = await readSession(store, req.params.id);
    res.status(result.status).json(result.body);
  });

  app.post("/api/sessions/:id/turns", (req, res) => {
    const id = req.params.id;
    const input = turnInput(req);
    enqueue(id, () => submitTurn(store, options.model, id, input))
      .then((result) => {
        res.status(result.status).json(result.body);
      })
      .catch((error: unknown) => {
        console.error(error instanceof Error ? error.name : "turn_failed");
        res.status(500).json({ error: "turn_failed" });
      });
  });

  app.post("/api/sessions/:id/solution", (req, res) => {
    enqueue(req.params.id, () => revealSolution(store, options.model, req.params.id))
      .then((result) => {
        res.status(result.status).json(result.body);
      })
      .catch((error: unknown) => {
        console.error(error instanceof Error ? error.name : "reveal_failed");
        res.status(500).json({ error: "reveal_failed" });
      });
  });

  app.post("/api/sessions/:id/reset", (req, res) => {
    enqueue(req.params.id, () => resetSession(store, req.params.id))
      .then((result) => {
        res.status(result.status).json(result.body);
      })
      .catch((error: unknown) => {
        console.error(error instanceof Error ? error.name : "reset_failed");
        res.status(500).json({ error: "reset_failed" });
      });
  });

  if (options.staticDir) {
    app.use(express.static(options.staticDir));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api")) {
        next();
        return;
      }
      res.sendFile(path.join(options.staticDir as string, "index.html"));
    });
  }

  return app;
}
