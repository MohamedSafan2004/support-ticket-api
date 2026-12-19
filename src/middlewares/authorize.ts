import type { RequestHandler } from "express";
import type { Role } from "../generated/prisma/client.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";

// the role is read from the database, so a demoted admin loses access immediately
export const authorize =
  (...roles: Role[]): RequestHandler =>
  async (_req, res, next) => {
    const user = await prisma.user.findUnique({
      where: { id: res.locals.userId },
      select: { role: true },
    });

    if (!user) throw new AppError(401, "User no longer exists");
    if (!roles.includes(user.role)) throw new AppError(403, "You do not have access to this resource");

    res.locals.role = user.role;
    next();
  };
