import { deleteCached, getCached, setCached } from "../cache/index.js";
import { Prisma } from "../generated/prisma/client.js";
import type { Role } from "../generated/prisma/client.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import type {
  CreateReplyInput,
  CreateTicketInput,
  ListTicketsInput,
  UpdateTicketInput,
} from "../schemas/ticket.js";

export interface Actor {
  id: string;
  role: Role;
}

const isStaff = (actor: Actor) => actor.role !== "CUSTOMER";

const ticketKey = (id: string) => `ticket:${id}`;
const STATS_KEY = "stats";

const listSelect = {
  id: true,
  number: true,
  subject: true,
  status: true,
  priority: true,
  createdAt: true,
  customer: { select: { email: true } },
} satisfies Prisma.TicketSelect;

// never select passwordHash: users are only exposed through explicit fields
const detailSelect = {
  id: true,
  number: true,
  subject: true,
  description: true,
  status: true,
  priority: true,
  createdAt: true,
  updatedAt: true,
  customerId: true,
  customer: { select: { email: true, role: true } },
  assignee: { select: { id: true, email: true } },
  replies: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      body: true,
      createdAt: true,
      author: { select: { email: true, role: true } },
    },
  },
} satisfies Prisma.TicketSelect;

type TicketDetail = Prisma.TicketGetPayload<{ select: typeof detailSelect }>;

export async function createTicket(actor: Actor, input: CreateTicketInput) {
  const ticket = await prisma.ticket.create({
    data: { ...input, customerId: actor.id },
    select: listSelect,
  });
  await deleteCached(STATS_KEY);
  return ticket;
}

export async function listTickets(actor: Actor, { status, priority, page, limit }: ListTicketsInput) {
  // customers only ever see their own tickets, whatever the query says
  const where: Prisma.TicketWhereInput = {
    ...(isStaff(actor) ? {} : { customerId: actor.id }),
    status,
    priority,
  };

  const [items, total] = await prisma.$transaction([
    prisma.ticket.findMany({
      where,
      select: listSelect,
      orderBy: { number: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.ticket.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function getTicket(actor: Actor, id: string) {
  // the cache holds the ticket itself, so the access check below runs on every read
  let ticket = await getCached<TicketDetail>(ticketKey(id));

  if (!ticket) {
    ticket = await prisma.ticket.findUnique({ where: { id }, select: detailSelect });
    if (ticket) await setCached(ticketKey(id), ticket);
  }

  // 404 rather than 403, so a customer cannot learn that someone else's ticket exists
  if (!ticket || (!isStaff(actor) && ticket.customerId !== actor.id)) {
    throw new AppError(404, "Ticket not found");
  }

  return ticket;
}

export async function updateTicket(actor: Actor, id: string, input: UpdateTicketInput) {
  if (input.assigneeId !== undefined) {
    if (actor.role !== "ADMIN") throw new AppError(403, "Only admins can assign tickets");

    if (input.assigneeId) {
      const assignee = await prisma.user.findFirst({
        where: { id: input.assigneeId, role: { in: ["AGENT", "ADMIN"] } },
        select: { id: true },
      });
      if (!assignee) throw new AppError(400, "Assignee must be an agent or an admin");
    }
  }

  try {
    await prisma.ticket.update({ where: { id }, data: input });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new AppError(404, "Ticket not found");
    }
    throw error;
  }

  await Promise.all([deleteCached(ticketKey(id)), deleteCached(STATS_KEY)]);
  return getTicket(actor, id);
}

export async function addReply(actor: Actor, ticketId: string, { body }: CreateReplyInput) {
  // also enforces that the actor is allowed to see this ticket
  const ticket = await getTicket(actor, ticketId);
  if (ticket.status === "CLOSED") throw new AppError(409, "This ticket is closed");

  const reply = await prisma.reply.create({
    data: { body, ticketId, authorId: actor.id },
    select: { id: true, body: true, createdAt: true, author: { select: { email: true, role: true } } },
  });

  await deleteCached(ticketKey(ticketId));
  return reply;
}

export function listStaff() {
  return prisma.user.findMany({
    where: { role: { in: ["AGENT", "ADMIN"] } },
    select: { id: true, email: true, role: true },
    orderBy: { email: "asc" },
  });
}

export async function getStats() {
  const cached = await getCached<Record<string, unknown>>(STATS_KEY);
  if (cached) return cached;

  const [byStatus, byPriority, unassignedActive] = await Promise.all([
    prisma.ticket.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.ticket.groupBy({ by: ["priority"], _count: { _all: true } }),
    prisma.ticket.count({ where: { assigneeId: null, status: { in: ["OPEN", "IN_PROGRESS"] } } }),
  ]);

  const stats = {
    byStatus: Object.fromEntries(byStatus.map((row) => [row.status, row._count._all])),
    byPriority: Object.fromEntries(byPriority.map((row) => [row.priority, row._count._all])),
    unassignedActive,
  };

  await setCached(STATS_KEY, stats);
  return stats;
}
