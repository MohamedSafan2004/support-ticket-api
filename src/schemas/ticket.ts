import { z } from "zod";

const status = z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]);
const priority = z.enum(["LOW", "MEDIUM", "HIGH"]);

export const createTicketSchema = z.object({
  subject: z.string().trim().min(3, "Subject must be at least 3 characters").max(120),
  description: z.string().trim().min(10, "Please describe the problem in at least 10 characters").max(5000),
  priority: priority.default("MEDIUM"),
});

export const listTicketsSchema = z.object({
  status: status.optional(),
  priority: priority.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateTicketSchema = z
  .object({
    status: status.optional(),
    priority: priority.optional(),
    assigneeId: z.uuid().nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const createReplySchema = z.object({
  body: z.string().trim().min(1, "Reply cannot be empty").max(5000),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type ListTicketsInput = z.infer<typeof listTicketsSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
export type CreateReplyInput = z.infer<typeof createReplySchema>;
