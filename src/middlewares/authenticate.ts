import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";

export const authenticate: RequestHandler = (req, res, next) => {
  const [scheme, token] = req.get("authorization")?.split(" ") ?? [];

  if (scheme !== "Bearer" || !token) {
    throw new AppError(401, "Authentication required");
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
    if (typeof payload === "string" || !payload.sub) throw new Error("Missing subject");
    res.locals.userId = payload.sub;
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }

  next();
};
