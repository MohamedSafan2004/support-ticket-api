import { Router } from "express";
import { authenticate } from "../middlewares/authenticate.js";
import { authorize } from "../middlewares/authorize.js";
import * as ticketService from "../services/tickets.js";

export const adminRouter = Router();

adminRouter.use(authenticate, authorize("ADMIN"));

adminRouter.get("/stats", async (_req, res) => {
  res.json(await ticketService.getStats());
});

adminRouter.get("/staff", async (_req, res) => {
  res.json(await ticketService.listStaff());
});
