import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authenticate } from "../middlewares/authenticate.js";
import { loginSchema, registerSchema } from "../schemas/auth.js";
import * as authService from "../services/auth.js";

export const authRouter = Router();

const credentialsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many attempts, try again later" },
});

authRouter.post("/register", credentialsLimiter, async (req, res) => {
  const input = registerSchema.parse(req.body);
  res.status(201).json(await authService.register(input));
});

authRouter.post("/login", credentialsLimiter, async (req, res) => {
  const input = loginSchema.parse(req.body);
  res.json(await authService.login(input));
});

authRouter.get("/me", authenticate, async (_req, res) => {
  res.json(await authService.getUser(res.locals.userId));
});
