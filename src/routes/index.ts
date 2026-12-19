import { Router } from "express";
import { adminRouter } from "./admin.js";
import { authRouter } from "./auth.js";
import { docsRouter } from "./docs.js";
import { healthRouter } from "./health.js";
import { ticketsRouter } from "./tickets.js";

export const router = Router();

router.use(healthRouter);
router.use("/docs", docsRouter);
router.use("/auth", authRouter);
router.use("/tickets", ticketsRouter);
router.use("/admin", adminRouter);
