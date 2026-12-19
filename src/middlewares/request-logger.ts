import type { Request } from "express";
import { pinoHttp } from "pino-http";
import { logger } from "../lib/logger.js";

export const requestLogger = pinoHttp({
  logger,
  autoLogging: { ignore: (req) => req.url?.startsWith("/docs") ?? false },
  serializers: {
    req: (req) => ({ method: req.method, url: req.url }),
    res: (res) => ({ statusCode: res.statusCode }),
    // the error handler already logs the real stack trace
    err: () => undefined,
  },
  customLogLevel: (_req, res) => {
    if (res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    return "info";
  },
  customSuccessMessage: (req, res, time) =>
    `${req.method} ${(req as Request).originalUrl} ${res.statusCode} ${Math.round(time)}ms`,
  customErrorMessage: (req, res) => `${req.method} ${(req as Request).originalUrl} ${res.statusCode}`,
});
