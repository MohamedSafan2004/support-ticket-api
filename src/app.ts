import { fileURLToPath } from "node:url";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmetImport from "helmet";
import { initCache } from "./cache/index.js";
import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middlewares/error-handler.js";
import { requestLogger } from "./middlewares/request-logger.js";
import { router } from "./routes/index.js";

// Vercel's type check reads helmet's CommonJS typings, so name the default export explicitly
const helmet = helmetImport as unknown as typeof import("helmet").default;

// resolves to the project root from both src/ and dist/
const publicDir = fileURLToPath(new URL("../public", import.meta.url));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests, try again later" },
});

export function createApp() {
  const app = express();

  // behind the host's proxy, rate limits need the visitor's IP rather than the proxy's
  if (env.NODE_ENV === "production") app.set("trust proxy", 1);

  app.use(helmet());
  // before the logger and the limiter, so page assets neither flood the logs nor use up the quota
  app.use(express.static(publicDir));
  app.use(requestLogger);
  app.use(apiLimiter);
  app.use(express.json({ limit: "10kb" }));
  app.use(router);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

// Vercel uses this default export as the entry point; locally server.ts starts its own instance.
// server.ts doesn't run on Vercel, so the cache is initialised here instead.
if (process.env.VERCEL) initCache();
export default createApp();
