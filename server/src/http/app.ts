import compression from "compression";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { TurnRequestSchema } from "@companion/contracts";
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

function turnInput(req: Request): TurnInput | null {
  const parsed = TurnRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) return null;
  const body = parsed.data;
  const header = cleanKey(req.get("Idempotency-Key") ?? "");
  const fromBody = body.idempotencyKey ? cleanKey(body.idempotencyKey) : "";
  return {
    message: cleanMessage(body.message ?? ""),
    proposedIndex: body.proposedIndex ?? null,
    marks: marksFrom(body.marks),
    idempotencyKey: header || fromBody || randomBytes(16).toString("hex"),
  };
}

function runSerialized(
  res: Response,
  id: string,
  allowed: boolean,
  task: () => Promise<{ status: number; body: unknown }>,
  failure: string,
): void {
  if (!requireSessionId(id, res)) return;
  if (!allowed) {
    rejectLimited(res);
    return;
  }
  enqueue(id, task)
    .then((result) => {
      if (!res.headersSent) res.status(result.status).json(result.body);
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.name : failure);
      if (!res.headersSent) res.status(500).json({ error: failure });
    });
}

export function createApp(options: { model: TutorModel | null; staticDir?: string; maxSessions?: number }) {
  const store = new SessionStore(options.maxSessions);
  const allowCreate = createLimiter(100, 60 * 60 * 1000);
  const allowRead = createLimiter(180, 10 * 60 * 1000);
  const allowMutation = createLimiter(60, 10 * 60 * 1000);
  const app = express();
  if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(compression());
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
  app.use(express.json({ limit: "32kb", strict: true }));
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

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
    if (!allowRead(clientKey(req))) {
      rejectLimited(res);
      return;
    }
    const result = await readSession(store, req.params.id);
    res.status(result.status).json(result.body);
  });

  app.post("/api/sessions/:id/turns", (req, res) => {
    const id = req.params.id;
    if (!requireSessionId(id, res)) return;
    if (!allowMutation(clientKey(req))) {
      rejectLimited(res);
      return;
    }
    const input = turnInput(req);
    if (!input) {
      res.status(400).json({ error: "invalid_request" });
      return;
    }
    runSerialized(res, id, true, () => submitTurn(store, options.model, id, input), "turn_failed");
  });

  app.post("/api/sessions/:id/solution", (req, res) => {
    const id = req.params.id;
    runSerialized(res, id, allowMutation(clientKey(req)), () => revealSolution(store, options.model, id), "reveal_failed");
  });

  app.post("/api/sessions/:id/reset", (req, res) => {
    const id = req.params.id;
    runSerialized(res, id, allowMutation(clientKey(req)), () => resetSession(store, id), "reset_failed");
  });

  if (options.staticDir) {
    app.use(
      express.static(options.staticDir, {
        index: false,
        maxAge: "1h",
        setHeaders(res, filePath) {
          if (filePath.endsWith("index.html")) {
            res.setHeader("Cache-Control", "no-cache");
            return;
          }
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      }),
    );
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api")) {
        next();
        return;
      }
      if (req.path.startsWith("/assets/") || path.extname(req.path)) {
        res.status(404).type("text/plain").send("Not found");
        return;
      }
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path.join(options.staticDir as string, "index.html"));
    });
  }

  app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const status =
      typeof error === "object" && error !== null && "status" in error && typeof error.status === "number"
        ? error.status
        : 500;
    const safe = status >= 400 && status < 600 ? status : 500;
    res.status(safe).json({ error: safe === 400 ? "invalid_json" : "server_error" });
  });

  return app;
}
