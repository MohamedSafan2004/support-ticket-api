import { Router } from "express";
import type { Response } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { authenticate } from "../middlewares/authenticate.js";
import { authorize } from "../middlewares/authorize.js";
import {
  createReplySchema,
  createTicketSchema,
  listTicketsSchema,
  updateTicketSchema,
} from "../schemas/ticket.js";
import * as ticketService from "../services/tickets.js";

export const ticketsRouter = Router();

const anyUser = authorize("CUSTOMER", "AGENT", "ADMIN");
const staffOnly = authorize("AGENT", "ADMIN");
const customerOnly = authorize("CUSTOMER");

const paramsSchema = z.object({ id: z.string().min(1) });

const actor = (res: Response): ticketService.Actor => ({ id: res.locals.userId, role: res.locals.role });

const limiter = (limit: number, message: string) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (_req, res) => res.locals.userId,
    message: { message },
  });

const createLimiter = limiter(30, "Ticket limit reached, try again later");
const replyLimiter = limiter(60, "Reply limit reached, try again later");

ticketsRouter.use(authenticate);

ticketsRouter.post("/", customerOnly, createLimiter, async (req, res) => {
  const input = createTicketSchema.parse(req.body);
  res.status(201).json(await ticketService.createTicket(actor(res), input));
});

ticketsRouter.get("/", anyUser, async (req, res) => {
  const query = listTicketsSchema.parse(req.query);
  res.json(await ticketService.listTickets(actor(res), query));
});

ticketsRouter.get("/:id", anyUser, async (req, res) => {
  const { id } = paramsSchema.parse(req.params);
  res.json(await ticketService.getTicket(actor(res), id));
});

ticketsRouter.patch("/:id", staffOnly, async (req, res) => {
  const { id } = paramsSchema.parse(req.params);
  const input = updateTicketSchema.parse(req.body);
  res.json(await ticketService.updateTicket(actor(res), id, input));
});

ticketsRouter.post("/:id/replies", anyUser, replyLimiter, async (req, res) => {
  const { id } = paramsSchema.parse(req.params);
  const input = createReplySchema.parse(req.body);
  res.status(201).json(await ticketService.addReply(actor(res), id, input));
});
