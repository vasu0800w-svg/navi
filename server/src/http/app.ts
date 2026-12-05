import compression from "compression";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import path from "node:path";
import type { TutorModel } from "../ai/types.js";
import {
  createSession,
  readSession,
  resetSession,
  revealSolution,
  submitTurn,
} from "../session/service.js";
import { SessionStore } from "../session/store.js";
import { clientKey, rejectLimited, requireSessionId, runSerialized } from "./guard.js";
import { createLimiter } from "./limit.js";
import { readTurn } from "./readTurn.js";

function applyGuards(app: express.Express, staticDir?: string): void {
  if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(compression());
  app.use(
    helmet({
      referrerPolicy: { policy: "no-referrer" },
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: staticDir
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
}

function serveClient(app: express.Express, staticDir: string): void {
  app.use(
    express.static(staticDir, {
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
    res.sendFile(path.join(staticDir, "index.html"));
  });
}

function reportFailure(error: unknown, _req: Request, res: Response, next: NextFunction): void {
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
}

export function createApp(options: { model: TutorModel | null; staticDir?: string; maxSessions?: number }) {
  const store = new SessionStore(options.maxSessions);
  const allowCreate = createLimiter(100, 60 * 60 * 1000);
  const allowRead = createLimiter(180, 10 * 60 * 1000);
  const allowMutation = createLimiter(60, 10 * 60 * 1000);
  const app = express();
  applyGuards(app, options.staticDir);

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
    const input = readTurn(req);
    if (!input) {
      res.status(400).json({ error: "invalid_request" });
      return;
    }
    runSerialized(res, id, () => submitTurn(store, options.model, id, input), "turn_failed");
  });

  app.post("/api/sessions/:id/solution", (req, res) => {
    const id = req.params.id;
    if (!requireSessionId(id, res)) return;
    if (!allowMutation(clientKey(req))) {
      rejectLimited(res);
      return;
    }
    runSerialized(res, id, () => revealSolution(store, options.model, id), "reveal_failed");
  });

  app.post("/api/sessions/:id/reset", (req, res) => {
    const id = req.params.id;
    if (!requireSessionId(id, res)) return;
    if (!allowMutation(clientKey(req))) {
      rejectLimited(res);
      return;
    }
    runSerialized(res, id, () => resetSession(store, id), "reset_failed");
  });

  if (options.staticDir) serveClient(app, options.staticDir);
  app.use(reportFailure);
  return app;
}
