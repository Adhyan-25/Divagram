import express from "express";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cors from "cors";
import { createRouter, type Deps } from "./routes/index.js";
import { errorHandler, notFound } from "./middleware/http.js";

export function createApp(deps: Deps, opts: { corsOrigin?: string; serveClient?: boolean } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => { res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("Cache-Control", "no-store"); next(); });
  app.use(cors({ origin: opts.corsOrigin ?? true }));
  app.use(express.json({ limit: "1mb" }));
  app.use("/api", createRouter(deps));
  // One-command demo: when the client has been built, serve it from the same port (SPA fallback for deep links).
  const dist = fileURLToPath(new URL("../../client/dist", import.meta.url));
  if (opts.serveClient !== false && existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: "1h" }));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(`${dist}/index.html`));
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
