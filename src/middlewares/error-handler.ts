import type { ErrorRequestHandler, RequestHandler } from "express";
import { z, ZodError } from "zod";
import { AppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";

export const notFound: RequestHandler = (req, _res, next) => {
  next(new AppError(404, `Route ${req.method} ${req.path} not found`));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({ message: "Validation failed", errors: z.flattenError(err).fieldErrors });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({ message: err.message });
    return;
  }

  // body-parser errors (malformed JSON, payload too large) carry their own 4xx status
  if (err.status >= 400 && err.status < 500) {
    res.status(err.status).json({ message: err.message });
    return;
  }

  logger.error(err);
  res.status(500).json({ message: "Internal server error" });
};
