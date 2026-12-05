import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createGeminiModel } from "./ai/gemini.js";
import { createApp } from "./http/app.js";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../../.env") });
dotenv.config({ path: path.resolve(here, "../.env") });

const model = createGeminiModel({
  apiKey: process.env.GEMINI_API_KEY,
  model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
});

const staticDir =
  process.env.SERVE_CLIENT === "1" ? path.resolve(here, "../../client/dist") : undefined;

const port = Number(process.env.PORT || 8787);
const app = createApp({ model, staticDir });

const server = app.listen(port, "0.0.0.0", () => {
  console.info(
    JSON.stringify({
      event: "listen",
      port,
      tutor: model ? "gemini" : "fallback",
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    }),
  );
});
server.requestTimeout = 30_000;
server.headersTimeout = 35_000;
server.keepAliveTimeout = 5_000;
