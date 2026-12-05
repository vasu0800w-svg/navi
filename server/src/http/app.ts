import cors from "cors";
import express, { type Request, type Response } from "express";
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
import { createLimiter } from "./limit.js";

const SESSION_ID = /^[a-f0-9]{64}$/;

function clientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || "local";
}

function rejectLimited(res: Response): void {
  res.setHeader("Retry-After", "60");
  res.status(429).json({ error: "rate_limited" });
}

function requireSessionId(id: string, res: Response): boolean {
  if (SESSION_ID.test(id)) return true;
  res.status(400).json({ error: "invalid_session" });
  return false;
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

function cleanMessage(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").slice(0, 1000);
}

function cleanKey(value: string): string {
  return value.replace(/[^\w.:-]/g, "").slice(0, 80);
}

function turnInput(req: Request): TurnInput {
  const body = req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : {};
  const header = cleanKey(req.get("Idempotency-Key") ?? "");
  const fromBody = typeof body.idempotencyKey === "string" ? cleanKey(body.idempotencyKey) : "";
  return {
    message: cleanMessage(body.message),
    proposedIndex: integerInRange(body.proposedIndex),
    marks: marksFrom(body.marks),
    idempotencyKey: header || fromBody || randomBytes(16).toString("hex"),
  };
}

export function createApp(options: { model: TutorModel | null; staticDir?: string }) {
  const store = new SessionStore();
  const allowCreate = createLimiter(100, 60 * 60 * 1000);
  const allowMutation = createLimiter(60, 10 * 60 * 1000);
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(
    helmet({
      referrerPolicy: { policy: "no-referrer" },
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: options.staticDir
        ? {
            directives: {
              defaultSrc: ["'self'"],
              baseUri: ["'self'"],
              formAction: ["'self'"],
              frameAncestors: ["'none'"],
              objectSrc: ["'none'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
              fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
              imgSrc: ["'self'", "data:"],
              connectSrc: ["'self'"],
            },
          }
        : false,
    }),
  );
  app.use((_req, res, next) => {
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });
  app.use(
    cors({
      origin: (process.env.CLIENT_ORIGIN ?? "http://localhost:5173").split(",").map((origin) => origin.trim()),
      methods: ["GET", "POST"],
      allowedHeaders: ["Content-Type", "Idempotency-Key"],
      maxAge: 600,
    }),
  );
  app.use(express.json({ limit: "32kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/sessions", async (req, res) => {
    if (!allowCreate(clientKey(req))) {
      rejectLimited(res);
      return;
    }
    const result = await createSession(store);
    res.status(result.status).json(result.body);
  });

  app.get("/api/sessions/:id", async (req, res) => {
    if (!requireSessionId(req.params.id, res)) return;
    const result = await readSession(store, req.params.id);
    res.status(result.status).json(result.body);
  });

  app.post("/api/sessions/:id/turns", (req, res) => {
    if (!requireSessionId(req.params.id, res)) return;
    if (!allowMutation(clientKey(req))) {
      rejectLimited(res);
      return;
    }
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
    if (!requireSessionId(req.params.id, res)) return;
    if (!allowMutation(clientKey(req))) {
      rejectLimited(res);
      return;
    }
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
    if (!requireSessionId(req.params.id, res)) return;
    if (!allowMutation(clientKey(req))) {
      rejectLimited(res);
      return;
    }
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
    app.use(
      express.static(options.staticDir, {
        index: false,
        maxAge: "1h",
        setHeaders(res, filePath) {
          if (filePath.endsWith("index.html")) res.setHeader("Cache-Control", "no-cache");
        },
      }),
    );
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
